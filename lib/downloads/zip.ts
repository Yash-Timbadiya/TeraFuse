import { crc32 } from "node:zlib";

/**
 * Writes a .zip as a stream, one file after another, without compressing and
 * without knowing a file's bytes ahead of time. Enough of the format for that
 * and no more: stored entries, checksums in data descriptors, UTF-8 names, and
 * the ZIP64 records for files or archives of 4 GB and over.
 */

export type ZipEntry = {
  /** Path inside the archive, with forward slashes. */
  name: string;
  /** Unix seconds. */
  mtime: number;
  /** The stream must deliver exactly this many bytes. */
  size: number;
  open(): ReadableStream<Uint8Array>;
};

const U32 = 0xffffffff;
const U16 = 0xffff;
/** Bit 3: sizes and checksum follow the data. Bit 11: the name is UTF-8. */
const FLAGS = 0x0808;

function dosStamp(seconds: number): { time: number; date: number } {
  // The format cannot name a moment before 1980.
  const at = new Date(Math.max(seconds, 315_619_200) * 1000);
  return {
    time: (at.getUTCHours() << 11) | (at.getUTCMinutes() << 5) | (at.getUTCSeconds() >> 1),
    date: ((at.getUTCFullYear() - 1980) << 9) | ((at.getUTCMonth() + 1) << 5) | at.getUTCDate(),
  };
}

function localHeader(name: Buffer, stamp: { time: number; date: number }, big: boolean): Buffer {
  const extra = big ? 20 : 0;
  const header = Buffer.alloc(30 + name.length + extra);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(big ? 45 : 20, 4);
  header.writeUInt16LE(FLAGS, 6);
  header.writeUInt16LE(0, 8);
  header.writeUInt16LE(stamp.time, 10);
  header.writeUInt16LE(stamp.date, 12);
  // Checksum and sizes are not known yet; a big file says so in both size fields.
  header.writeUInt32LE(0, 14);
  header.writeUInt32LE(big ? U32 : 0, 18);
  header.writeUInt32LE(big ? U32 : 0, 22);
  header.writeUInt16LE(name.length, 26);
  header.writeUInt16LE(extra, 28);
  name.copy(header, 30);
  if (big) {
    header.writeUInt16LE(0x0001, 30 + name.length);
    header.writeUInt16LE(16, 32 + name.length);
  }
  return header;
}

function descriptor(crc: number, size: number, big: boolean): Buffer {
  const record = Buffer.alloc(big ? 24 : 16);
  record.writeUInt32LE(0x08074b50, 0);
  record.writeUInt32LE(crc, 4);
  if (big) {
    record.writeBigUInt64LE(BigInt(size), 8);
    record.writeBigUInt64LE(BigInt(size), 16);
  } else {
    record.writeUInt32LE(size, 8);
    record.writeUInt32LE(size, 12);
  }
  return record;
}

function centralHeader(name: Buffer, stamp: { time: number; date: number }, crc: number, size: number, offset: number, big: boolean): Buffer {
  const far = offset >= U32;
  const extra = (big ? 16 : 0) + (far ? 8 : 0);
  const header = Buffer.alloc(46 + name.length + (extra ? extra + 4 : 0));
  header.writeUInt32LE(0x02014b50, 0);
  header.writeUInt16LE(45, 4);
  header.writeUInt16LE(big || far ? 45 : 20, 6);
  header.writeUInt16LE(FLAGS, 8);
  header.writeUInt16LE(0, 10);
  header.writeUInt16LE(stamp.time, 12);
  header.writeUInt16LE(stamp.date, 14);
  header.writeUInt32LE(crc, 16);
  header.writeUInt32LE(big ? U32 : size, 20);
  header.writeUInt32LE(big ? U32 : size, 24);
  header.writeUInt16LE(name.length, 28);
  header.writeUInt16LE(extra ? extra + 4 : 0, 30);
  header.writeUInt32LE(far ? U32 : offset, 42);
  name.copy(header, 46);
  if (extra) {
    let at = 46 + name.length;
    header.writeUInt16LE(0x0001, at);
    header.writeUInt16LE(extra, at + 2);
    at += 4;
    if (big) {
      header.writeBigUInt64LE(BigInt(size), at);
      header.writeBigUInt64LE(BigInt(size), at + 8);
      at += 16;
    }
    if (far) header.writeBigUInt64LE(BigInt(offset), at);
  }
  return header;
}

function ending(count: number, directoryBytes: number, directoryOffset: number): Buffer {
  const big = count >= U16 || directoryBytes >= U32 || directoryOffset >= U32;
  const end = Buffer.alloc((big ? 76 : 0) + 22);
  let at = 0;
  if (big) {
    end.writeUInt32LE(0x06064b50, 0);
    end.writeBigUInt64LE(BigInt(44), 4);
    end.writeUInt16LE(45, 12);
    end.writeUInt16LE(45, 14);
    end.writeBigUInt64LE(BigInt(count), 24);
    end.writeBigUInt64LE(BigInt(count), 32);
    end.writeBigUInt64LE(BigInt(directoryBytes), 40);
    end.writeBigUInt64LE(BigInt(directoryOffset), 48);
    end.writeUInt32LE(0x07064b50, 56);
    end.writeBigUInt64LE(BigInt(directoryOffset + directoryBytes), 64);
    end.writeUInt32LE(1, 72);
    at = 76;
  }
  end.writeUInt32LE(0x06054b50, at);
  end.writeUInt16LE(Math.min(count, U16), at + 8);
  end.writeUInt16LE(Math.min(count, U16), at + 10);
  end.writeUInt32LE(Math.min(directoryBytes, U32), at + 12);
  end.writeUInt32LE(Math.min(directoryOffset, U32), at + 16);
  return end;
}

/** Entries are asked for one at a time, each only when the one before it has been written out. */
export function zipStream(entries: AsyncIterable<ZipEntry>, onEnd?: () => void): ReadableStream<Uint8Array> {
  const source = entries[Symbol.asyncIterator]();
  const directory: Buffer[] = [];
  let offset = 0;
  let ended = false;
  let open:
    | { reader: ReadableStreamDefaultReader<Uint8Array>; name: Buffer; stamp: { time: number; date: number }; size: number; big: boolean; start: number; crc: number; got: number }
    | undefined;

  function end() {
    if (ended) return;
    ended = true;
    onEnd?.();
  }

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        if (!open) {
          const next = await source.next();
          if (next.done) {
            const bytes = directory.reduce((sum, header) => sum + header.length, 0);
            for (const header of directory) controller.enqueue(header);
            controller.enqueue(ending(directory.length, bytes, offset));
            controller.close();
            end();
            return;
          }
          const entry = next.value;
          const name = Buffer.from(entry.name, "utf8");
          const big = entry.size >= U32;
          const stamp = dosStamp(entry.mtime);
          const header = localHeader(name, stamp, big);
          open = { reader: entry.open().getReader(), name, stamp, size: entry.size, big, start: offset, crc: 0, got: 0 };
          offset += header.length;
          controller.enqueue(header);
          return;
        }

        const { done, value } = await open.reader.read();
        if (!done) {
          open.crc = crc32(value, open.crc);
          open.got += value.length;
          offset += value.length;
          controller.enqueue(value);
          return;
        }
        if (open.got !== open.size) throw new Error("A file ended early.");
        const tail = descriptor(open.crc, open.size, open.big);
        directory.push(centralHeader(open.name, open.stamp, open.crc, open.size, open.start, open.big));
        offset += tail.length;
        open = undefined;
        controller.enqueue(tail);
      } catch (error) {
        await open?.reader.cancel().catch(() => undefined);
        await source.return?.().catch(() => undefined);
        end();
        controller.error(error);
      }
    },
    async cancel() {
      await open?.reader.cancel().catch(() => undefined);
      await source.return?.().catch(() => undefined);
      end();
    },
  });
}

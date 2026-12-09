import {
  ArrowDownToLine,
  Check,
  Cloud,
  File,
  Film,
  Folder,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Layers3,
  LockKeyhole,
} from "lucide-react";
import styles from "./illustrations.module.css";

export function DriveIllustration() {
  return (
    <div className={styles.drive} aria-hidden="true">
      <div className={styles.sources}>
        <div><Film />Videos</div>
        <div><ImageIcon />Photos</div>
        <div><Cloud />Archive</div>
      </div>
      <div className={styles.routes}><i /><i /><i /></div>
      <div className={styles.window}>
        <div className={styles.windowHeader}><Layers3 />All accounts</div>
        <div className={styles.windowBody}>
          <div><Folder />Showreels</div>
          <div><Folder />Photos</div>
          <div><File />Project archive</div>
        </div>
        <div className={styles.driveStatus}><Check />Merged by folder</div>
      </div>
    </div>
  );
}

export function ConnectionIllustration() {
  return (
    <div className={styles.connection} aria-hidden="true">
      <div className={styles.cookieWindow}>
        <div className={styles.windowHeader}><Globe />terabox.com</div>
        <div className={styles.cookieBody}>
          <div className={styles.cookieTab}>Application <span>/</span> Cookies</div>
          <div className={styles.cookieRow}><KeyRound /><strong>ndus</strong><span>••••••••</span></div>
        </div>
      </div>
      <div className={styles.cookieLock}><LockKeyhole /></div>
    </div>
  );
}

export function TransferIllustration() {
  return (
    <div className={styles.transfer} aria-hidden="true">
      <div className={styles.transferLanes}><i /><i /><i /></div>
      <div className={styles.transferTile}><ArrowDownToLine /></div>
    </div>
  );
}

export function FolderIllustration() {
  return (
    <div className={styles.folder} aria-hidden="true">
      <span><File /></span>
      <span><Folder /></span>
    </div>
  );
}

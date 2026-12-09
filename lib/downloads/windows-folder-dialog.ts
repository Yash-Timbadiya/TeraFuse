// Windows PowerShell ships with Windows. Use the Shell dialog's folder mode
// through COM so it has the same navigation as Explorer's Open dialog.
export const windowsFolderDialog = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class NativeFolderDialog
{
    private const uint PickFolders = 0x20;
    private const uint ForceFileSystem = 0x40;
    private const uint FileSystemPath = 0x80058000;
    private const int Cancelled = unchecked((int)0x800704C7);

    [ComImport, Guid("DC1C5A9C-E88A-4DDE-A5A1-60F82A20AEF7")]
    private class FileOpenDialog { }

    // The unused members preserve the IFileDialog vtable order through GetResult.
    [ComImport, Guid("42F85136-DB7E-439C-85F1-E4075D135FC8"),
     InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IFileDialog
    {
        [PreserveSig] int Show(IntPtr owner);
        void SetFileTypes();
        void SetFileTypeIndex();
        void GetFileTypeIndex();
        void Advise();
        void Unadvise();
        void SetOptions(uint options);
        uint GetOptions();
        void SetDefaultFolder();
        void SetFolder(IShellItem folder);
        void GetFolder();
        void GetCurrentSelection();
        void SetFileName();
        void GetFileName();
        void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string title);
        void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string label);
        void SetFileNameLabel();
        IShellItem GetResult();
    }

    [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"),
     InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IShellItem
    {
        void BindToHandler();
        void GetParent();
        [return: MarshalAs(UnmanagedType.LPWStr)]
        string GetDisplayName(uint format);
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern int SHCreateItemFromParsingName(
        string path, IntPtr bindContext, ref Guid interfaceId, out IShellItem item);

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    public static string Choose(string start)
    {
        var dialog = (IFileDialog)new FileOpenDialog();
        dialog.SetOptions(dialog.GetOptions() | PickFolders | ForceFileSystem);
        dialog.SetTitle("Choose a download folder");
        dialog.SetOkButtonLabel("Select Folder");

        Guid shellItemId = typeof(IShellItem).GUID;
        IShellItem initialFolder;
        if (SHCreateItemFromParsingName(start, IntPtr.Zero, ref shellItemId, out initialFolder) == 0)
            dialog.SetFolder(initialFolder);

        int result = dialog.Show(GetForegroundWindow());
        if (result == Cancelled)
            return "";

        Marshal.ThrowExceptionForHR(result);
        return dialog.GetResult().GetDisplayName(FileSystemPath);
    }
}
'@
[Console]::Write([NativeFolderDialog]::Choose($env:TERAFUSE_FOLDER_PICKER_START))
`;

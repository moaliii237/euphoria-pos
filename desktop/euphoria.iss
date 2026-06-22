; Inno Setup script for Euphoria (tile & ceramics shop management).
; Produces a per-user installer (no administrator rights required) that drops the portable app
; built by scripts/pack-portable.mjs, plus Start-menu and desktop shortcuts.
;
; Build:  "%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe" euphoria.iss
; Output: release\Euphoria-Setup-<version>.exe

#define MyAppName "Euphoria"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "Euphoria"
#define MyAppExe "Euphoria.exe"

[Setup]
AppId={{8F2A6C10-3B7E-4D9A-9C21-7E4B5A1D0F33}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=release
OutputBaseFilename=Euphoria-Setup-{#MyAppVersion}
SetupIconFile=build\icon.ico
UninstallDisplayIcon={app}\{#MyAppExe}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"

[Files]
Source: "release\Euphoria\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExe}"
Name: "{group}\Uninstall {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExe}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExe}"; Description: "Launch {#MyAppName}"; Flags: nowait postinstall skipifsilent

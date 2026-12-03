; ex3.iss - ex[3] skin installer for foobar2000 x64
; Build:  installer\stage-payload.ps1   (collects payload/ first)
;         iscc installer\ex3.iss        (or compile in Compil32)

#define APPNAME "ex3 skin for foobar2000"
#ifndef APPVER
#define APPVER "0.7"
#endif

[Setup]
AppName={#APPNAME}
AppVerName=ex3 setup {#APPVER}
AppVersion={#APPVER}
AppId={{A9E37D2E-5C4B-4F3E-9A2D-7E5B3D0C0E33}
OutputDir=out
OutputBaseFilename=ex3-setup
Compression=lzma2/max
SolidCompression=yes
DisableProgramGroupPage=yes
DefaultDirName={autopf}\ex3
DisableDirPage=yes
Uninstallable=no
SetupLogging=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog commandline
WizardStyle=modern
MinVersion=10.0

[Messages]
WelcomeLabel2=This will install the ex[3] skin%non top of foobar2000 x64.%n%nThe payload includes Columns UI, Spider Monkey Panel, OpenHacks, the skin files and a ready-made layout.

[Components]
Name: "core";   Description: "Core skin + UI components (skin files, Columns UI, Spider Monkey Panel, OpenHacks)"; Types: full custom; Flags: fixed
Name: "layout"; Description: "Ready-made layout + theme (overwrites CUI layout; existing configuration is backed up)"; Types: full

[Files]
; core components (dll may be locked if fb2k is running -> restartreplace)
Source: "payload\user-components-x64\foo_ui_columns\*";            DestDir: "{code:ProfileDir}\user-components-x64\foo_ui_columns";            Components: core; Flags: ignoreversion recursesubdirs createallsubdirs restartreplace
Source: "payload\user-components-x64\foo_spider_monkey_panel\*";   DestDir: "{code:ProfileDir}\user-components-x64\foo_spider_monkey_panel";   Components: core; Flags: ignoreversion recursesubdirs createallsubdirs restartreplace
Source: "payload\user-components-x64\foo_openhacks_mod\*";         DestDir: "{code:ProfileDir}\user-components-x64\foo_openhacks_mod";         Components: core; Flags: ignoreversion recursesubdirs createallsubdirs restartreplace
; skin -> <profile>\ex3\
Source: "payload\ex3\*"; DestDir: "{code:ProfileDir}\ex3"; Components: core; \
        Check: not Ex3Junctioned; Flags: ignoreversion recursesubdirs createallsubdirs
; ready CUI layout - existing configuration\ is backed up first (CurStepChanged)
Source: "payload\configuration\*"; DestDir: "{code:ProfileDir}\configuration"; Components: layout; \
        Flags: ignoreversion recursesubdirs createallsubdirs
Source: "payload\theme.fth"; DestDir: "{code:ProfileDir}"; Components: layout; \
        Flags: ignoreversion skipifsourcedoesntexist

[InstallDelete]
; stock UIHacks hooks the same window - must not coexist with foo_openhacks_mod
Type: filesandordirs; Name: "{code:ProfileDir}\user-components-x64\foo_uihacks"
Type: filesandordirs; Name: "{code:ProfileDir}\user-components-x64\uihacks"
Type: files;          Name: "{code:ProfileDir}\user-components-x64\foo_uihacks.dll"
Type: filesandordirs; Name: "{code:ProfileDir}\user-components\foo_uihacks"
Type: files;          Name: "{code:ProfileDir}\user-components\foo_uihacks.dll"

[Run]
Filename: "{code:Fb2kExe}"; Description: "Launch foobar2000"; \
          Flags: postinstall nowait skipifsilent unchecked

[Code]
var
  Fb2kDir, Detected: string;
  UIHacksFound: Boolean;
  Fb2kPage: TWizardPage;
  Fb2kEdit: TNewEdit;

function GetUserDefaultUILanguage: Cardinal;
  external 'GetUserDefaultUILanguage@kernel32.dll stdcall';

{ ---- small file helpers (Inno has no binary peek, so read PE header) ---- }
function ReadWord(F: TFileStream; Off: Cardinal): Word;
var B: AnsiString;
begin
  SetLength(B, 2);
  F.Position := Off;
  F.ReadBuffer(B, 2);
  Result := Word(Ord(B[1])) or (Word(Ord(B[2])) shl 8);
end;
function ReadDword(F: TFileStream; Off: Cardinal): Cardinal;
var B: AnsiString;
begin
  SetLength(B, 4);
  F.Position := Off;
  F.ReadBuffer(B, 4);
  Result := Cardinal(Ord(B[1])) or (Cardinal(Ord(B[2])) shl 8) or
            (Cardinal(Ord(B[3])) shl 16) or (Cardinal(Ord(B[4])) shl 24);
end;
function IsX64Exe(const Path: string): Boolean;
var F: TFileStream;
begin
  Result := False;
  try
    F := TFileStream.Create(Path, fmOpenRead or fmShareDenyWrite);
    try
      // IMAGE_FILE_MACHINE_AMD64 = $8664 at PE-header offset +4
      Result := ReadWord(F, ReadDword(F, $3C) + 4) = $8664;
    finally
      F.Free;
    end;
  except
  end;
end;

{ ---- fb2k detection ---- }
function RegFb2kAt(RootKey: Integer; const SubKey: string): string;
var S: string;
begin
  Result := '';
  if RegQueryStringValue(RootKey, SubKey, 'InstallLocation', S)
      and FileExists(S + '\foobar2000.exe') then
    Result := S;
end;
function RegFb2k(RootKey: Integer): string;
begin
  // fb2k x64 registers as 'foobar2000 (x64)', older/x86 builds as 'foobar2000'
  Result := RegFb2kAt(RootKey,
    'SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\foobar2000');
  if Result = '' then
    Result := RegFb2kAt(RootKey,
      'SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\foobar2000 (x64)');
end;
function DetectFb2k(): string;
begin
  Result := RegFb2k(HKLM64);
  if Result = '' then Result := RegFb2k(HKCU64);
  if Result = '' then Result := RegFb2k(HKLM32);
  if Result = '' then Result := RegFb2k(HKCU32);
end;

{ ---- paths ---- }
function Fb2kExe(Param: string): string;
begin
  Result := Fb2kDir + '\foobar2000.exe';
end;
function ProfileDir(Param: string): string;
begin
  // portable: profile\ lives next to the exe; standard: %APPDATA%\foobar2000-v2
  if DirExists(Fb2kDir + '\profile') then
    Result := Fb2kDir + '\profile'
  else
    Result := ExpandConstant('{userappdata}\foobar2000-v2');
end;

{ ---- junction detection ---- }
function GetFileAttributesW(lpFileName: string): DWORD;
  external 'GetFileAttributesW@kernel32.dll stdcall';
function IsJunction(const Path: string): Boolean;
var A: DWORD;
begin
  A := GetFileAttributesW(Path);
  Result := (A <> $FFFFFFFF) and ((A and $400) <> 0);  // FILE_ATTRIBUTE_REPARSE_POINT
end;
function Ex3Junctioned(): Boolean;
var P: string;
begin
  P := ProfileDir('') + '\ex3';
  // dev machines live-link <profile>\ex3 -> <repo>\skin (tools/deploy-skin.ps1).
  // Inno refuses to traverse such junctions ("untrusted mount point") and doesn't
  // need to: the link target already IS the latest skin. With hardlinks the dir
  // looks real, but overwriting would silently break the links - so also skip
  // whenever a repo checkout sits next to the portable (<fb2kdir>\..\skin).
  Result := IsJunction(P) or FileExists(Fb2kDir + '\..\skin\main.js');
  if Result then
    Log('ex3 skin files skipped - ' + P + ' is live-linked to the repo skin\');
end;

{ ---- existing components scan (informational + uihacks conflict) ---- }
procedure ScanProfile;
var C: string;
begin
  C := ProfileDir('') + '\user-components-x64';
  Detected := '';
  if DirExists(C + '\foo_ui_columns') then
    Detected := Detected + 'columns-ui, ';
  if DirExists(C + '\foo_spider_monkey_panel') then
    Detected := Detected + 'smp, ';
  if DirExists(C + '\foo_openhacks_mod') or DirExists(C + '\foo_openhacks') then
    Detected := Detected + 'openhacks, ';
  if Detected <> '' then
    SetLength(Detected, Length(Detected) - 2)
  else
    Detected := '(none)';
  UIHacksFound := DirExists(C + '\foo_uihacks') or DirExists(C + '\uihacks') or
                  FileExists(C + '\foo_uihacks.dll') or
                  FileExists(ProfileDir('') + '\user-components\foo_uihacks.dll');
end;

{ ---- wizard ----
   Custom page instead of TInputDirWizardPage: the stock page rejects paths
   containing /, " etc. BEFORE our code runs - here we normalize first ---- }
function NormalizeDir(S: string): string;
begin
  S := Trim(S);
  StringChangeEx(S, '/', '\', True);              // accept C:/... paste
  if (Length(S) >= 2) and (S[1] = '"') and (S[Length(S)] = '"') then
    S := Copy(S, 2, Length(S) - 2);               // strip surrounding quotes
  Result := RemoveBackslashUnlessRoot(S);
end;

procedure OnBrowse(Sender: TObject);
var D: string;
begin
  D := Fb2kEdit.Text;
  if BrowseForFolder('Select the folder containing foobar2000.exe', D, False) then
    Fb2kEdit.Text := D;
end;

procedure OnDownloadLink(Sender: TObject);
var Rc: Integer;
begin
  ShellExec('', 'https://www.foobar2000.org/download', '', '', SW_SHOW, ewNoWait, Rc);
end;

procedure InitializeWizard;
var Descr: string;
    Lbl, Lbl2, Hint, Link: TNewStaticText;
    Btn: TNewButton;
begin
  Fb2kDir := DetectFb2k();
  Descr := 'Folder containing foobar2000.exe (installed or portable).' + #13#10 +
           'Profile target: <exe>\profile for portable, %APPDATA%\foobar2000-v2 for installed.';
  if Fb2kDir = '' then
    Descr := 'foobar2000 x64 was not found in the registry - install the 64-bit' + #13#10 +
             'build from the link below and run it once so the profile exists,' + #13#10 +
             'then pick its folder here. Portable builds work too:' + #13#10 +
             'extract the exe anywhere and browse to it.' + #13#10 + #13#10 + Descr;
  Fb2kPage := CreateCustomPage(wpWelcome, 'foobar2000 location', 'Where is foobar2000?');

  Lbl := TNewStaticText.Create(Fb2kPage);
  Lbl.Parent := Fb2kPage.Surface;
  Lbl.Caption := Descr;
  Lbl.Left := 0; Lbl.Top := 0;
  Lbl.Width := Fb2kPage.SurfaceWidth;
  Lbl.WordWrap := True; Lbl.AutoSize := True;

  // hand-rolled hyperlink: styled static text (no link control in Inno 7)
  Link := TNewStaticText.Create(Fb2kPage);
  Link.Parent := Fb2kPage.Surface;
  Link.Caption := 'Download foobar2000 x64: https://www.foobar2000.org/download';
  Link.Left := 0;
  Link.Top := Lbl.Top + Lbl.Height + ScaleY(10);
  Link.AutoSize := True;
  Link.Font.Color := clBlue;
  Link.Font.Style := [fsUnderline];
  Link.Cursor := crHand;
  Link.OnClick := @OnDownloadLink;

  Lbl2 := TNewStaticText.Create(Fb2kPage);
  Lbl2.Parent := Fb2kPage.Surface;
  Lbl2.Caption := 'foobar2000 folder:';
  Lbl2.Left := 0; Lbl2.Top := Link.Top + Link.Height + ScaleY(16);

  Fb2kEdit := TNewEdit.Create(Fb2kPage);
  Fb2kEdit.Parent := Fb2kPage.Surface;
  Fb2kEdit.Left := 0; Fb2kEdit.Top := Lbl2.Top + Lbl2.Height + ScaleY(4);
  Fb2kEdit.Width := Fb2kPage.SurfaceWidth - ScaleX(80);

  Btn := TNewButton.Create(Fb2kPage);
  Btn.Parent := Fb2kPage.Surface;
  Btn.Caption := 'Browse...';
  Btn.Left := Fb2kEdit.Left + Fb2kEdit.Width + ScaleX(8);
  Btn.Top := Fb2kEdit.Top - ScaleY(2);
  Btn.Width := Fb2kPage.SurfaceWidth - Btn.Left;
  Btn.OnClick := @OnBrowse;

  Hint := TNewStaticText.Create(Fb2kPage);
  Hint.Parent := Fb2kPage.Surface;
  Hint.Caption := 'Tip: if foobar2000 asks which user interface module to use' + #13#10 +
                  'on first launch, choose Columns UI.';
  Hint.Left := 0;
  Hint.Top := Fb2kEdit.Top + Fb2kEdit.Height + ScaleY(16);
  Hint.Width := Fb2kPage.SurfaceWidth;
  Hint.WordWrap := True; Hint.AutoSize := True;

  if Fb2kDir <> '' then
    Fb2kEdit.Text := Fb2kDir;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var Exe: string;
begin
  Result := True;
  if CurPageID <> Fb2kPage.ID then exit;
  Exe := NormalizeDir(Fb2kEdit.Text) + '\foobar2000.exe';
  if not FileExists(Exe) then begin
    MsgBox('foobar2000.exe not found at:' + #13#10 + Exe, mbError, MB_OK);
    Result := False; exit;
  end;
  if not IsX64Exe(Exe) then begin
    MsgBox('That foobar2000 is a 32-bit build - the payload components are x64-only.',
      mbError, MB_OK);
    Result := False; exit;
  end;
  Fb2kDir := NormalizeDir(Fb2kEdit.Text);
  ScanProfile();
  if UIHacksFound then
    // stock UIHacks and OpenHacks both hook the main window - incompatible
    if MsgBox('UIHacks is installed in this profile. It conflicts with ' +
        'OpenHacks and will be REMOVED during install. Continue?',
        mbConfirmation, MB_OKCANCEL) = IDCANCEL then
      Result := False;
end;

function UpdateReadyMemo(Space, NewLine, MemoUserInfoInfo, MemoDirInfo,
  MemoTypeInfo, MemoComponentsInfo, MemoGroupInfo, MemoTasksInfo: String): String;
begin
  Result := 'foobar2000:' + NewLine + Space + Fb2kDir + NewLine +
            'Profile:' + NewLine + Space + ProfileDir('') + NewLine +
            'Existing components:' + NewLine + Space + Detected + NewLine +
            MemoDirInfo + MemoTypeInfo + MemoComponentsInfo +
            MemoGroupInfo + MemoTasksInfo;
end;

{ ---- install steps ---- }
procedure CurStepChanged(CurStep: TSetupStep);
var Src, Dst, L: string;
    LA: AnsiString;
    Rc: Integer;
begin
  Log('ex3: step=' + IntToStr(Integer(CurStep)) + ' profile=' + ProfileDir(''));
  if CurStep = ssInstall then begin
    Log('ex3: ssInstall begin');
    // "over existing" mode: back up configuration\ before our layout lands
    Src := ProfileDir('') + '\configuration';
    if DirExists(Src) and WizardIsComponentSelected('layout') then begin
      Dst := ProfileDir('') + '\configuration.bak-' +
             GetDateTimeString('yyyymmdd-hhnnss', '-', '-');
      Log('ex3: backup ' + Src + ' -> ' + Dst);
      Exec(ExpandConstant('{sys}\robocopy.exe'),
           '"' + Src + '" "' + Dst + '" /E /NFL /NDL /NJH /NJS /NP',
           ProfileDir(''), SW_HIDE, ewWaitUntilTerminated, Rc);
      Log('ex3: robocopy rc=' + IntToStr(Rc));
    end;
  end;
  if CurStep = ssPostInstall then begin
    Log('ex3: ssPostInstall begin');
    // language from the OS UI - primary LANGID -> ISO 639-1.
    // skin matches it against strings.json and falls back to 'en'.
    L := 'en';
    case GetUserDefaultUILanguage() and $3FF of
      $01: L := 'ar'; $02: L := 'bg'; $03: L := 'ca'; $04: L := 'zh';
      $05: L := 'cs'; $06: L := 'da'; $07: L := 'de'; $08: L := 'el';
      $09: L := 'en'; $0A: L := 'es'; $0B: L := 'fi'; $0C: L := 'fr';
      $0D: L := 'he'; $0E: L := 'hu'; $0F: L := 'is'; $10: L := 'it';
      $11: L := 'ja'; $12: L := 'ko'; $13: L := 'nl'; $14: L := 'no';
      $15: L := 'pl'; $16: L := 'pt'; $18: L := 'ro'; $19: L := 'ru';
      $1A: L := 'hr'; $1B: L := 'sk'; $1C: L := 'sq'; $1D: L := 'sv';
      $1E: L := 'th'; $1F: L := 'tr'; $21: L := 'id'; $22: L := 'uk';
      $23: L := 'be'; $24: L := 'sl'; $25: L := 'et'; $26: L := 'lv';
      $27: L := 'lt'; $29: L := 'fa'; $2A: L := 'vi';
    end;
    LA := L;
    SaveStringToFile(ProfileDir('') + '\ex3_lang.txt', LA, False);
    Log('ex3: lang file written: ' + L);
  end;
end;

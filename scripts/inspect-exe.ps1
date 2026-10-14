$dllPath = (Resolve-Path 'PhamMemTuLuyen_600Cau_BCA/TuluyenSathachLyThuyet.exe').Path
$asm = [Reflection.Assembly]::LoadFrom($dllPath)
$asm.GetTypes() | ForEach-Object { $_.FullName }

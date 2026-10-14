$dllPath = (Resolve-Path 'PhamMemTuLuyen_600Cau_BCA/ESmart.Data.dll').Path
$asm = [Reflection.Assembly]::LoadFrom($dllPath)
$chType = $asm.GetType('ESmart.Data.CauHoi')
$ch = [Activator]::CreateInstance($chType)
Write-Host "CauHoi methods:"
$chType.GetMethods() | ForEach-Object { $_.Name }

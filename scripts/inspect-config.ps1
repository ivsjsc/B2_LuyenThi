$dllPath = (Resolve-Path 'PhamMemTuLuyen_600Cau_BCA/ESmart.Config.dll').Path
$asm = [Reflection.Assembly]::LoadFrom($dllPath)
$asm.GetTypes() | ForEach-Object { 
    Write-Host $_.FullName
    $_.GetMethods() | ForEach-Object {
        if ($_.IsPublic) {
            Write-Host "  " $_.Name
        }
    }
}

$dllPath = (Resolve-Path 'PhamMemTuLuyen_600Cau_BCA/ESmart.Data.dll').Path
$asm = [Reflection.Assembly]::LoadFrom($dllPath)
$asm.GetTypes() | ForEach-Object { 
    Write-Host $_.FullName
    $_.GetMethods() | ForEach-Object {
        if ($_.IsPublic -and $_.DeclaringType -eq $asm.GetType($_.DeclaringType.FullName)) {
            Write-Host "  " $_.Name
        }
    }
}

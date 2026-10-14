Add-Type -AssemblyName System.Drawing

$dllPath = (Resolve-Path 'PhamMemTuLuyen_600Cau_BCA/ESmart.QData.dll').Path
$asm = [Reflection.Assembly]::LoadFrom($dllPath)
$resName = 'ESmart.QData.Properties.Resources.resources'
$stream = $asm.GetManifestResourceStream($resName)
$rr = New-Object System.Resources.ResourceReader($stream)

$allKeys = @()
$enumerator = $rr.GetEnumerator()
while ($enumerator.MoveNext()) {
    $allKeys += $enumerator.Key
}

Write-Host "Total keys: $($allKeys.Count)"
$matched231 = $allKeys -match '231'
Write-Host "231: $matched231"
$matched288 = $allKeys -match '288'
Write-Host "288: $matched288"
$matchedFuel = $allKeys -match 'fuel'
Write-Host "fuel: $matchedFuel"
$allKeys | Where-Object { $_ -match '^[a-zA-Z]' } | ForEach-Object { Write-Host "Non-numeric key: $_" }

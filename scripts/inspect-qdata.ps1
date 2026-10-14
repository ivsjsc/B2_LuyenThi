Add-Type -AssemblyName System.Drawing

$dllPath = (Resolve-Path 'PhamMemTuLuyen_600Cau_BCA/ESmart.QData.dll').Path
$asm = [Reflection.Assembly]::LoadFrom($dllPath)
$resName = 'ESmart.QData.Properties.Resources.resources'
$stream = $asm.GetManifestResourceStream($resName)
$rr = New-Object System.Resources.ResourceReader($stream)

$entries = @()
$enumerator = $rr.GetEnumerator()
while ($enumerator.MoveNext()) {
    $entries += [PSCustomObject]@{
        Key = $enumerator.Key
        Type = $enumerator.Value.GetType().FullName
    }
}

Write-Host "Total entries in ESmart.QData.dll: $($entries.Count)"
$entries | Select-Object -First 30 | Format-Table -AutoSize

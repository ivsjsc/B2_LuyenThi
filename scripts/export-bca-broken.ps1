Add-Type -AssemblyName System.Drawing

$dllPath = (Resolve-Path 'PhamMemTuLuyen_600Cau_BCA/ESmart.QData.dll').Path
$asm = [Reflection.Assembly]::LoadFrom($dllPath)
$resName = 'ESmart.QData.Properties.Resources.resources'
$stream = $asm.GetManifestResourceStream($resName)
$rr = New-Object System.Resources.ResourceReader($stream)

$outDir = (Resolve-Path 'reports').Path + "/bca-broken-raw"
if (!(Test-Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir | Out-Null
}

$targetIds = @(
  74, 191, 239, 294, 317, 335, 351,
  366, 376, 389, 409, 418, 419, 420,
  429, 433, 449, 454, 473, 483, 491,
  495, 499, 503, 510, 514, 518, 522,
  526, 537, 541, 545, 549, 560, 571,
  575, 579, 586, 593, 597
)

$targetKeys = @{}
foreach ($id in $targetIds) {
    $targetKeys["_$id"] = $id
}

$enumerator = $rr.GetEnumerator()
$saved = 0
while ($enumerator.MoveNext()) {
    $k = $enumerator.Key
    if ($targetKeys.ContainsKey($k)) {
        $bmp = $enumerator.Value
        $id = $targetKeys[$k]
        $outPath = "$outDir/q$id.png"
        $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
        $saved++
        Write-Host "Exported Q$id from BCA"
    }
}
Write-Host "Finished exporting $saved raw BCA images to $outDir"

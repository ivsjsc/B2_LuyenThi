Add-Type -AssemblyName System.Drawing

$dllPath = (Resolve-Path 'PhamMemTuLuyen_600Cau_BCA/ESmart.QData.dll').Path
$asm = [Reflection.Assembly]::LoadFrom($dllPath)
$resName = 'ESmart.QData.Properties.Resources.resources'
$stream = $asm.GetManifestResourceStream($resName)
$rr = New-Object System.Resources.ResourceReader($stream)

$enumerator = $rr.GetEnumerator()
$saved = 0
while ($enumerator.MoveNext()) {
    if ($enumerator.Key -eq '_586' -or $enumerator.Key -eq '_74' -or $enumerator.Key -eq '_191' -or $enumerator.Key -eq '_239' -or $enumerator.Key -eq '_294') {
        $bmp = $enumerator.Value
        $outPath = "C:/Users/nbi29/.gemini/antigravity-ide/brain/cf75b07d-68c8-4675-a09a-3acf9f3caf5d/scratch/bca$($enumerator.Key).png"
        $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
        Write-Host "Saved $($enumerator.Key) to $outPath"
        $saved++
    }
}
Write-Host "Done, saved $saved files."

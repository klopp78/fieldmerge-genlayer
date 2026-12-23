Add-Type -AssemblyName System.Drawing
$img=[Drawing.Bitmap]::new(512,512)
$g=[Drawing.Graphics]::FromImage($img)
$g.SmoothingMode='AntiAlias'
$g.Clear([Drawing.ColorTranslator]::FromHtml('#126653'))
$pen=[Drawing.Pen]::new([Drawing.Color]::White,37)
$pen.LineJoin='Round'
$g.DrawLines($pen,[Drawing.Point[]]@([Drawing.Point]::new(128,122),[Drawing.Point]::new(128,214),[Drawing.Point]::new(256,316),[Drawing.Point]::new(384,214),[Drawing.Point]::new(384,122)))
$g.DrawLine($pen,256,310,256,402)
$g.FillEllipse([Drawing.Brushes]::White,76,64,104,104)
$g.FillEllipse([Drawing.Brushes]::White,332,64,104,104)
$g.FillEllipse([Drawing.Brushes]::Gold,196,344,120,120)
$img.Save((Join-Path $PSScriptRoot 'public/logo.png'),[Drawing.Imaging.ImageFormat]::Png)
$pen.Dispose()
$g.Dispose()
$img.Dispose()

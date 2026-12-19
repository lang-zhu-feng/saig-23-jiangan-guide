param([string]$Path,[string]$Language)
$ErrorActionPreference="Stop"
Add-Type -AssemblyName System.Speech
$sp=New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice=$sp.GetInstalledVoices().VoiceInfo | Where-Object {$_.Culture.Name -eq $Language} | Select-Object -First 1
if(!$voice){throw "Language pack missing"}
$sp.SelectVoice($voice.Name)
$sp.SetOutputToWaveFile($Path)
$sp.Speak([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::ReadLine())))
$sp.Dispose()

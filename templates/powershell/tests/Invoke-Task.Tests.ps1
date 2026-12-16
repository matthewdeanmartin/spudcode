BeforeAll { . "$PSScriptRoot/../src/Invoke-Task.ps1" }

Describe 'Invoke-Task' {
    It 'loads the command' {
        Get-Command Invoke-Task | Should -Not -BeNullOrEmpty
    }
}

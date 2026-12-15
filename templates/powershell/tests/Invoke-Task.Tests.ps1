BeforeAll { . "$PSScriptRoot/../src/Invoke-Task.ps1" }

Describe 'Invoke-Task' {
    It 'uses the supplied name' {
        Invoke-Task -Name Ada | Should -Be 'Hello, Ada!'
    }
}

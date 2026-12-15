BeforeAll { . "$PSScriptRoot/../src/Get-Greeting.ps1" }

Describe 'Get-Greeting' {
    It 'uses the supplied name' {
        Get-Greeting -Name Ada | Should -Be 'Hello, Ada!'
    }
}

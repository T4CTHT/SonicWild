param (
    [Parameter(Mandatory=$true)]
    [string[]]$ips
)

# Get current timestamp in proper format
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

# Loop through each IP and sync time
foreach ($ip in $ips) {
    Write-Host " Syncing time to $ip..."
try {
    ssh chatak@$ip "sudo date -s '$timestamp'"
    Write-Host " Time synced on $ip"
} catch {
    Write-Host " Failed to sync time on ${ip}: $_"
}

}

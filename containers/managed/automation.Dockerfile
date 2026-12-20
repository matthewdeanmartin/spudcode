FROM spudcode-core:local
USER root
ADD --checksum=sha256:bbd6fdb8e97bd7533b21cb01d7ca876a084bf485fb46f26fd3f70e775f089fc2 https://packages.microsoft.com/debian/12/prod/pool/main/p/powershell/powershell_7.4.19-1.deb_amd64.deb /tmp/powershell.deb
ADD --checksum=sha256:4a27904c6814a5fbe4758f8e49861f6a1994aee77b71165a5c43c0371ba6c580 https://cdn.powershellgallery.com/packages/pester.5.7.1.nupkg /tmp/pester.zip
RUN apt-get update && apt-get install -y --no-install-recommends /tmp/powershell.deb && python3 -m zipfile -e /tmp/pester.zip /usr/local/share/powershell/Modules/Pester/5.7.1 && rm -rf /var/lib/apt/lists/* /tmp/pester.zip /tmp/powershell.deb
ENV POWERSHELL_TELEMETRY_OPTOUT=1 POWERSHELL_UPDATECHECK=Off
ADD --checksum=sha256:e86c97d44bb1bc8a1de35e753b85ea1d938f6f9f881639a181507e079bca4556 https://cdn.powershellgallery.com/packages/psscriptanalyzer.1.24.0.nupkg /tmp/analyzer.zip
RUN python3 -m zipfile -e /tmp/analyzer.zip /usr/local/share/powershell/Modules/PSScriptAnalyzer/1.24.0 && rm /tmp/analyzer.zip
USER 1000:1000

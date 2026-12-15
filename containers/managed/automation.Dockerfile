FROM smallcode-core:local
USER root
ADD --checksum=sha256:bbd6fdb8e97bd7533b21cb01d7ca876a084bf485fb46f26fd3f70e775f089fc2 https://packages.microsoft.com/debian/12/prod/pool/main/p/powershell/powershell_7.4.19-1.deb_amd64.deb /tmp/powershell.deb
ADD --checksum=sha256:4a27904c6814a5fbe4758f8e49861f6a1994aee77b71165a5c43c0371ba6c580 https://cdn.powershellgallery.com/packages/pester.5.7.1.nupkg /tmp/pester.zip
RUN apt-get update && apt-get install -y --no-install-recommends /tmp/powershell.deb && python3 -m zipfile -e /tmp/pester.zip /usr/local/share/powershell/Modules/Pester/5.7.1 && rm -rf /var/lib/apt/lists/* /tmp/pester.zip /tmp/powershell.deb
ENV POWERSHELL_TELEMETRY_OPTOUT=1 POWERSHELL_UPDATECHECK=Off
USER 1000:1000

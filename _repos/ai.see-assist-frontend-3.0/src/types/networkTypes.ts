export interface NetworkStatus {
  timestamp: string;
  status: {
    interfaces: NetworkInterface[];
    connectivity: Connectivity;
    internet: Internet;
    dns: DNS;
    tailscale: Tailscale;
  };
}

export interface NetworkInterface {
  name: string;
  status: string;
  addressingMethod: string;
  speed: number;
  details: string;
  ipAddresses: string[];
  subnetMask: string;
  defaultGateway: string;
  dhcpServer: string;
  dnsServers: string[];
}

export interface Connectivity {
  isOperational: boolean;
  details: {
    activeInterface: string;
    addressType: string;
    lastAttempt: string;
  };
}

export interface Internet {
  isOperational: boolean;
  details: {
    latency: string;
    packetLoss: string;
    lastAttempt: string;
  };
}

export interface DNS {
  isOperational: boolean;
  details: {
    primaryDNS: string;
    lastAttempt: string;
  };
}

export interface Tailscale {
  isOperational: boolean;
  details: {
    activeInterface: string;
    latency: string;
    lastAttempt: string;
  };
}

export interface NetworkStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: NetworkStatus | null;
}

export interface NetworkCheckConfig {
  internetCheckEnabled: boolean;
  dnsCheckEnabled: boolean;
  tailscaleCheckEnabled: boolean;
}

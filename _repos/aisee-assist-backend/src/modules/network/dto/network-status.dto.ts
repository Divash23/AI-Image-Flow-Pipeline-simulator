import { ApiProperty } from '@nestjs/swagger';

export class NetworkInterfaceDto {
    @ApiProperty({
        description: 'Name of the network interface',
        example: 'services1',
    })
    name!: string;

    @ApiProperty({
        description: 'Current status of the interface',
        enum: ['UP', 'DOWN', 'UNKNOWN'],
        example: 'UP',
    })
    status!: string;

    @ApiProperty({
        description: 'Method used for IP address assignment',
        enum: ['STATIC', 'DHCP'],
        example: 'STATIC',
    })
    addressingMethod!: string;

    @ApiProperty({
        description: 'Network interface speed in Mbps',
        example: 10000,
    })
    speed!: number;

    @ApiProperty({
        description:
            'Detailed information about the interface including IP, Gateway, MAC address',
        example:
            'IPv4: 192.168.65.6/255.255.255.255, Gateway: 192.168.65.1, MAC: d6:1c:af:11:5b:fb, Speed: 10000 Mbps',
    })
    details!: string;
}

export class ConnectivityDetailsDto {
    @ApiProperty({
        description: 'Name of the currently active network interface',
        example: 'services1',
    })
    activeInterface!: string;

    @ApiProperty({
        description: 'Type of IP addressing being used',
        enum: ['STATIC', 'DHCP'],
        example: 'STATIC',
    })
    addressType!: string;

    @ApiProperty({
        description: 'Current IP address',
        example: '192.168.65.6',
    })
    ipAddress!: string;

    @ApiProperty({
        description: 'Subnet mask',
        example: '255.255.255.255',
    })
    subnetMask!: string;
}

export class ConnectivityStatusDto {
    @ApiProperty({
        description: 'Whether the network connectivity is operational',
        example: true,
    })
    isOperational!: boolean;

    @ApiProperty({
        description: 'Detailed connectivity information',
        type: ConnectivityDetailsDto,
    })
    details!: ConnectivityDetailsDto;
}

export class InternetDetailsDto {
    @ApiProperty({
        description: 'Network latency measurement',
        example: '4.376ms',
    })
    latency!: string;

    @ApiProperty({
        description: 'Percentage of packet loss',
        example: '0.000%',
    })
    packetLoss!: string;

    @ApiProperty({
        description: 'Gateway IP address',
        example: '192.168.65.1',
    })
    gateway!: string;
}

export class SubCheckDetailsDto {
    @ApiProperty({
        description: 'Latency measurement',
        example: '786ms',
        required: false,
    })
    latency?: string;

    @ApiProperty({
        description: 'Error message if check failed',
        required: false,
    })
    error?: string;

    @ApiProperty({
        description: 'Timestamp of the last check attempt',
        example: '2025-02-07T09:12:32.347Z',
        required: false,
    })
    lastAttempt?: string;
}

export class SubCheckDto {
    @ApiProperty({
        description: 'Name of the sub-check',
        example: 'Ubuntu Update Server',
    })
    name!: string;

    @ApiProperty({
        description: 'Whether the sub-check target is reachable',
        example: true,
    })
    isOperational!: boolean;

    @ApiProperty({
        description: 'Detailed sub-check information',
        type: SubCheckDetailsDto,
    })
    details!: SubCheckDetailsDto;
}

export class InternetStatusDto {
    @ApiProperty({
        description: 'Whether internet connectivity is operational',
        example: true,
    })
    isOperational!: boolean;

    @ApiProperty({
        description: 'Detailed internet connectivity information',
        type: InternetDetailsDto,
    })
    details!: InternetDetailsDto;

    @ApiProperty({
        description:
            'Infrastructure service reachability checks (Ubuntu, Nvidia, Container Registry, SFTP)',
        type: [SubCheckDto],
        required: false,
    })
    subChecks?: SubCheckDto[];
}

export class DnsDetailsDto {
    @ApiProperty({
        description: 'Primary DNS server address',
        example: '192.168.65.7',
    })
    primaryDNS!: string;

    @ApiProperty({
        description: 'Timestamp of the last DNS resolution attempt',
        example: '2025-02-07T09:12:32.347Z',
    })
    lastAttempt!: string;
}

export class DnsStatusDto {
    @ApiProperty({
        description: 'Whether DNS resolution is operational',
        example: true,
    })
    isOperational!: boolean;

    @ApiProperty({
        description: 'Detailed DNS information',
        type: DnsDetailsDto,
    })
    details!: DnsDetailsDto;
}

export class TailscaleDetailsDto {
    @ApiProperty({
        description: 'Active Tailscale interface name',
        example: 'tailscale',
    })
    activeInterface!: string;

    @ApiProperty({
        description: 'Tailscale connection latency information',
        example: 'DERP: Warsaw (19.2ms)',
    })
    latency!: string;

    @ApiProperty({
        description: 'Timestamp of the last connection attempt',
        example: '2025-02-07T09:12:34.710Z',
    })
    lastAttempt!: string;
}

export class TailscaleStatusDto {
    @ApiProperty({
        description: 'Whether Tailscale connection is operational',
        example: true,
    })
    isOperational!: boolean;

    @ApiProperty({
        description: 'Detailed Tailscale information',
        type: TailscaleDetailsDto,
    })
    details!: TailscaleDetailsDto;

    @ApiProperty({
        description:
            'Tailscale infrastructure checks (login server, control plane)',
        type: [SubCheckDto],
        required: false,
    })
    subChecks?: SubCheckDto[];
}

export class NetworkStatusDto {
    @ApiProperty({
        description: 'List of all network interfaces',
        type: [NetworkInterfaceDto],
    })
    interfaces!: NetworkInterfaceDto[];

    @ApiProperty({
        description: 'Overall network connectivity status',
        type: ConnectivityStatusDto,
    })
    connectivity!: ConnectivityStatusDto;

    @ApiProperty({
        description: 'Internet connectivity status',
        type: InternetStatusDto,
    })
    internet!: InternetStatusDto;

    @ApiProperty({
        description: 'DNS resolution status',
        type: DnsStatusDto,
    })
    dns!: DnsStatusDto;

    @ApiProperty({
        description: 'Tailscale VPN status',
        type: TailscaleStatusDto,
    })
    tailscale!: TailscaleStatusDto;
}

export class NetworkStatusResponseDto {
    @ApiProperty({
        description: 'Timestamp when the status was checked',
        example: '2025-02-07T09:12:34.710Z',
    })
    timestamp!: string;

    @ApiProperty({
        description: 'Network status information',
        type: NetworkStatusDto,
    })
    status!: NetworkStatusDto;
}

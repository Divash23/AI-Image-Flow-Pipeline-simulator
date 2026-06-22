export interface SequenceSettings {
    setNr: number;
    sequencerSetNext: number;
    exposureTime_us: number;
    frameCount: number;
    horizontalBinningOrDecimation: number;
    verticalBinningOrDecimation: number;
}

export interface CameraSettings {
    exposureTime: number;
    pixelFormat: string;
    userSet: string;
    exposureTimeTrigger: boolean;
    exposureAuto: boolean;
    gain: number;
    mtu: number;
    gainAuto: boolean;
    triggerSource: string;
    triggerMode: boolean;
    binningHorizontal: number;
    binningVertical: number;
    acquisitionFrameRate: number;
    reverseX: boolean;
    reverseY: boolean;
    sequencer: boolean;
    sequences: SequenceSettings[];
    liveView: boolean;
}

export class SequenceBaseEventDto {
    sequenceName!: string;
    sequenceUid!: string;
    totalSteps!: number;
    timestamp!: number;
}

export class SequenceStartedEventDto extends SequenceBaseEventDto {
    currentStep!: number;
}

export class SequenceProgressEventDto extends SequenceBaseEventDto {
    currentStep!: number;
    progress!: number; // 0-100
}

export class SequenceFinishedEventDto extends SequenceBaseEventDto {
    completedSteps!: number;
}

export class SequenceStoppedEventDto extends SequenceBaseEventDto {
    stoppedAtStep!: number;
}

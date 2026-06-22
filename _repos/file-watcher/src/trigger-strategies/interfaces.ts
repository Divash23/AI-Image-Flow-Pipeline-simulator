import { Subject } from 'rxjs';

import { ComponentDataDto } from '../dto';

interface ITriggerStrategy {
    events$: Subject<ComponentDataDto>;
}

export { ITriggerStrategy };

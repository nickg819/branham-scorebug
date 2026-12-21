import { action } from '@elgato/streamdeck';
import { ID, KeyBase } from './key-base';

@action({ UUID: `${ID}.score` })
export class ScoreAction extends KeyBase { protected readonly kind = 'score'; }

@action({ UUID: `${ID}.foul` })
export class FoulAction extends KeyBase { protected readonly kind = 'foul'; }

@action({ UUID: `${ID}.timeout` })
export class TimeoutAction extends KeyBase { protected readonly kind = 'timeout'; }

@action({ UUID: `${ID}.clock` })
export class ClockAction extends KeyBase { protected readonly kind = 'clock'; }

@action({ UUID: `${ID}.period` })
export class PeriodAction extends KeyBase { protected readonly kind = 'period'; }

@action({ UUID: `${ID}.visibility` })
export class VisibilityAction extends KeyBase { protected readonly kind = 'visibility'; }

@action({ UUID: `${ID}.note` })
export class NoteAction extends KeyBase { protected readonly kind = 'note'; }

@action({ UUID: `${ID}.horn` })
export class HornAction extends KeyBase { protected readonly kind = 'horn'; }

@action({ UUID: `${ID}.doublefoul` })
export class DoubleFoulAction extends KeyBase { protected readonly kind = 'doubleFoul'; }

@action({ UUID: `${ID}.card` })
export class CardAction extends KeyBase { protected readonly kind = 'card'; }

@action({ UUID: `${ID}.pk` })
export class PkAction extends KeyBase { protected readonly kind = 'pk'; }

@action({ UUID: `${ID}.final` })
export class FinalAction extends KeyBase { protected readonly kind = 'final'; }

@action({ UUID: `${ID}.clockadjust` })
export class ClockAdjustAction extends KeyBase { protected readonly kind = 'clockAdjust'; }

@action({ UUID: `${ID}.slate` })
export class SlateAction extends KeyBase { protected readonly kind = 'slate'; }

@action({ UUID: `${ID}.lower` })
export class LowerAction extends KeyBase { protected readonly kind = 'lower'; }

@action({ UUID: `${ID}.clearshow` })
export class ClearShowAction extends KeyBase { protected readonly kind = 'clearShow'; }

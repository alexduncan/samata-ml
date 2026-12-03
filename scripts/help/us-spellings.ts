const VERB_STEMS = [
	'regular',
	'normal',
	'optim',
	'standard',
	'general',
	'categor',
	'visual',
	'binar',
	'minim',
	'maxim'
];

/** Closed inventory of US spellings checked in authored Help prose. */
export const US_SPELLINGS: ReadonlyMap<string, string> = new Map([
	...VERB_STEMS.flatMap((stem) =>
		['ize', 'izes', 'ized', 'izing', 'ization', 'izations'].map((ending): [string, string] => [
			stem + ending,
			stem + ending.replace('z', 's')
		])
	),
	['analyze', 'analyse'],
	['analyzes', 'analyses'],
	['analyzed', 'analysed'],
	['analyzing', 'analysing'],
	['color', 'colour'],
	['colors', 'colours'],
	['colored', 'coloured'],
	['coloring', 'colouring'],
	['center', 'centre'],
	['centers', 'centres'],
	['centered', 'centred'],
	['centering', 'centring'],
	['behavior', 'behaviour'],
	['behaviors', 'behaviours'],
	['neighbor', 'neighbour'],
	['neighbors', 'neighbours'],
	['neighboring', 'neighbouring'],
	['modeled', 'modelled'],
	['modeling', 'modelling'],
	['modeler', 'modeller'],
	['labeled', 'labelled'],
	['labeling', 'labelling']
]);

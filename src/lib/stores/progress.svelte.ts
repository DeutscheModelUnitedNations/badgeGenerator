export type GenerationPhase = 'pages' | 'saving';

let generationMaxPage = $state<number>(0);
let generationCurrentPage = $state<number>(0);
let generationPhase = $state<GenerationPhase>('pages');

export const setGenerationProgress = (maxPage: number, currentPage: number) => {
	generationMaxPage = maxPage;
	generationCurrentPage = currentPage;
};
export const resetGenerationProgress = (maxPage?: number) => {
	generationMaxPage = maxPage || generationMaxPage;
	generationCurrentPage = 0;
	generationPhase = 'pages';
};

export const setGenerationPhase = (phase: GenerationPhase) => {
	generationPhase = phase;
};

export const getGenerationPhase = () => generationPhase;

export const getGenerationProgress = () => {
	return {
		generationMaxPage,
		generationCurrentPage
	};
};

export const getGenerationProgressText = () => {
	return `${generationCurrentPage}/${generationMaxPage}`;
};

export const getGenerationProgressPercent = () => {
	const progress = Math.floor((generationCurrentPage / generationMaxPage) * 100);
	if (isNaN(progress)) return 0;
	return progress;
};

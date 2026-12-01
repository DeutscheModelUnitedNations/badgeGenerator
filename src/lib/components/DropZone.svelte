<script lang="ts">
	import type { ImageListItem } from '$lib/types';
	import { imageExtension, imageTitleFromFileName, uploadImage } from '$lib/ui/imageApi';

	interface Props {
		onUpload?: (images: ImageListItem[]) => void;
		accept?: string;
	}

	let { onUpload, accept = '.png,.jpg,.jpeg,.svg' }: Props = $props();

	let isDragging = $state(false);
	let isUploading = $state(false);
	let uploadProgress = $state<{ name: string; progress: number }[]>([]);
	let fileInput: HTMLInputElement;
	let customTitle = $state('');

	function handleDragEnter(e: DragEvent) {
		e.preventDefault();
		isDragging = true;
	}

	function handleDragLeave(e: DragEvent) {
		e.preventDefault();
		isDragging = false;
	}

	function handleDragOver(e: DragEvent) {
		e.preventDefault();
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		isDragging = false;
		const files = e.dataTransfer?.files;
		if (files && files.length > 0) {
			processFiles(files);
		}
	}

	function handleFileSelect(e: Event) {
		const target = e.target as HTMLInputElement;
		if (target.files && target.files.length > 0) {
			processFiles(target.files);
		}
	}

	/** Uploads one file; progress -1 marks a failure, 100 success. */
	async function uploadFile(file: File, index: number, total: number) {
		const extension = imageExtension(file.name);
		if (!extension) {
			uploadProgress[index].progress = -1;
			return undefined;
		}
		const title = total === 1 && customTitle ? customTitle : imageTitleFromFileName(file.name);
		uploadProgress[index].progress = 50;
		const image = await uploadImage(file, title, extension).catch(() => undefined);
		uploadProgress[index].progress = image ? 100 : -1;
		return image;
	}

	async function processFiles(files: FileList) {
		isUploading = true;
		uploadProgress = Array.from(files).map((f) => ({ name: f.name, progress: 0 }));
		const uploadedImages: ImageListItem[] = [];

		for (let i = 0; i < files.length; i++) {
			const image = await uploadFile(files[i], i, files.length);
			if (image) uploadedImages.push(image);
		}

		if (uploadedImages.length > 0) onUpload?.(uploadedImages);

		customTitle = '';
		if (fileInput) fileInput.value = '';

		setTimeout(() => {
			isUploading = false;
			uploadProgress = [];
		}, 1500);
	}
</script>

<div class="w-full max-w-2xl">
	<div class="mb-3">
		<input
			type="text"
			placeholder="Bildname (optional, nur für einzelne Bilder)"
			bind:value={customTitle}
			class="input input-bordered w-full"
		/>
	</div>

	<div
		role="button"
		tabindex="0"
		class="border-2 border-dashed p-8 text-center transition-all cursor-pointer
			{isDragging ? 'border-primary bg-primary/10' : 'border-base-300 hover:border-primary/50'}"
		ondragenter={handleDragEnter}
		ondragleave={handleDragLeave}
		ondragover={handleDragOver}
		ondrop={handleDrop}
		onclick={() => fileInput.click()}
		onkeydown={(e) => e.key === 'Enter' && fileInput.click()}
	>
		<input
			type="file"
			{accept}
			multiple
			bind:this={fileInput}
			onchange={handleFileSelect}
			class="hidden"
		/>

		{#if isUploading}
			<div class="space-y-2">
				{#each uploadProgress as item}
					<div class="flex items-center gap-3">
						<span class="text-sm truncate max-w-48">{item.name}</span>
						{#if item.progress === -1}
							<span class="badge badge-error badge-sm">Fehler</span>
						{:else if item.progress === 100}
							<span class="badge badge-success badge-sm">Fertig</span>
						{:else}
							<progress class="progress progress-primary w-24" value={item.progress} max="100"
							></progress>
						{/if}
					</div>
				{/each}
			</div>
		{:else}
			<div class="flex flex-col items-center gap-2">
				<i class="fa-sharp-duotone fa-sharp fa-solid fa-cloud-arrow-up text-5xl text-base-content/50"></i>
				<p class="font-bold">
					{isDragging ? 'Dateien hier ablegen' : 'Bilder hierher ziehen oder klicken'}
				</p>
				<p class="text-sm text-base-content/60">PNG, JPG, JPEG, SVG (max. 10MB)</p>
			</div>
		{/if}
	</div>
</div>

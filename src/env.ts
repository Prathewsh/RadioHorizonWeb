import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	SPOTIFY_CLIENT_ID: { schema: (value) => value?.trim() },
	AUDD_API_TOKEN: { schema: (value) => value?.trim() }
});

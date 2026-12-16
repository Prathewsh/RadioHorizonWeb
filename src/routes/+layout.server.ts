import { SPOTIFY_CLIENT_ID } from '$app/env/private';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = () => {
	return {
		spotifyClientId: SPOTIFY_CLIENT_ID ?? ''
	};
};

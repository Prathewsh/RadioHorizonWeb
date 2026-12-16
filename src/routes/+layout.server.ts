import { env } from '$env/dynamic/private';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = () => {
	return {
		spotifyClientId: env.SPOTIFY_CLIENT_ID ?? ''
	};
};

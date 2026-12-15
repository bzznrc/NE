import type { SceneDefinition } from '../../../core/types';
import { baseLocation } from '../../sceneHelpers';

// The runtime and memory IDs continue to resolve schema 6 saves from this stop.
const location = baseLocation('tokyo-night', 'vietnam', 'Hanoi', 'Concon House', 'Evening', 'hanoiConconHouse');
location.seats = { nur: { x: 922, y: 800 }, enrico: { x: 1093, y: 800 } };
location.spawn = location.seats.nur;
location.companionSpawn = location.seats.enrico;
location.walkArea = [{ x: 795, y: 770 }, { x: 1200, y: 770 }, { x: 1200, y: 865 }, { x: 795, y: 865 }];

export const hanoi: SceneDefinition = {
    location,
    protagonist: 'nur',
    companion: true,
    fixedSeating: true,
    memories: [{
        id: 'tokyo-night-memory', title: 'Outside Concon House', subtitle: 'Hanoi / an evening together',
        caption: 'The steps of Concon House in a quiet Hanoi alley at evening.', asset: 'hanoiConconHouse', placeholder: true,
    }],
    observations: {},
};

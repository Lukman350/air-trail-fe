import { connectTraffic, EmergencyAlert } from '@/features/traffic';
import { AlertBanner } from '@/features/alerts';
import { useEffect } from 'react';
import './sync';
import { ButtonLocate, PlaneSheet } from '@/features/flight';
import { MeasureButton } from '@/features/measure';
import { NearbyButton } from '@/features/nearby';
import { Search } from '@/features/search';
import { useAirport } from '@/features/airport';
import { usePlayback } from '@/features/playback';
import { readPlaybackLink, withPlayback } from '@/features/playback/model/playbackLink';
import Dock from './dock/Dock';
import Logo from './Logo';
import MapView from './MapView';

// Read once: the address changes when the app starts
const pageUrl = new URL(window.location.href);
const playbackLink = readPlaybackLink(pageUrl);

function App() {
  const { fetchAirport } = useAirport();

  useEffect(() => {
    if (!playbackLink) {
      connectTraffic();
      return;
    }

    usePlayback.getState().openLink(playbackLink, pageUrl.searchParams.get('flight') ?? undefined);
    // Reloading later shows live traffic again
    window.history.replaceState(null, '', withPlayback(new URL(window.location.href)));
  }, []);

  useEffect(() => {
    fetchAirport();
  }, [fetchAirport]);

  return (
    <>
      <MapView />
      <Logo />
      <Search />
      <EmergencyAlert />
      <AlertBanner />
      <NearbyButton />
      <MeasureButton />
      <ButtonLocate />
      <Dock />
      <PlaneSheet />
    </>
  );
}

export default App;

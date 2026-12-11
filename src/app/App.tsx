import { connectTraffic, EmergencyAlert } from '@/features/traffic';
import { useEffect } from 'react';
import './sync';
import { ButtonLocate, PlaneSheet } from '@/features/flight';
import { Search } from '@/features/search';
import { useAirport } from '@/features/airport';
import Dock from './dock/Dock';
import Logo from './Logo';
import MapView from './MapView';

function App() {
  const { fetchAirport } = useAirport();

  useEffect(() => {
    connectTraffic();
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
      <ButtonLocate />
      <Dock />
      <PlaneSheet />
    </>
  );
}

export default App;

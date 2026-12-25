import { Scene } from './components/Scene';
import { HUD } from './components/HUD';
import { CockpitHUD } from './components/CockpitHUD';

export function App() {
  return (
    <main className="relative h-full w-full overflow-hidden bg-[#b6c9d6]">
      <Scene />
      <CockpitHUD />
      <HUD />
    </main>
  );
}

export default App;

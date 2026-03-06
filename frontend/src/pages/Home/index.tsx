import FeatureCard from "./components/FeatureCard";
import GenerationsList from "./components/GenerationsList";

export default function Home() {
  return (
    <div className="flex flex-col items-center gap-8 py-12">
      <h1 className="text-4xl font-bold">WorldGen</h1>
      <p className="text-muted-foreground text-lg">Generate 3D worlds from images</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl w-full">
        <FeatureCard
          title="Image to Scene"
          description="Generate a single 3D scene from an image"
          to="/generate"
          buttonLabel="Get Started"
        />
        {/**
         * 
         */}
        <FeatureCard
          title="World from Pano"
          description="Generate a 3D scene from a 360° panorama"
          to="/pano"
          buttonLabel="Pano Mode"
          variant="secondary"
        />

      </div>

      <GenerationsList />
    </div>
  );
}

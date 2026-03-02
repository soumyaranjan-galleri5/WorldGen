import { useStore, ActionTypes } from "@/store";
import { proxyUrl } from "@/lib/supabase";

export default function ImagePreview() {
  const { state, dispatch } = useStore();

  if (!state.url) return null;

  const handleRemove = () => {
    dispatch({ type: ActionTypes.SET_URL, payload: "" });
  };

  return (
    <div className="relative inline-block w-20 h-20 rounded-md border bg-background shadow-md overflow-hidden">
      <img
        src={proxyUrl(state.url)}
        alt="Uploaded preview"
        className="object-cover w-full h-full"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = "none";
        }}
      />
      <button
        type="button"
        onClick={handleRemove}
        className="absolute top-0.5 right-0.5 w-5 h-5 flex items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
        aria-label="Remove image"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
}

import { useStore, ActionTypes } from "@/store";
import { Textarea } from "@/components/ui/textarea";

export default function PromptInput() {
  const { state, dispatch } = useStore();

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium">Prompt</label>
      <Textarea
        placeholder="Describe the 3D scene you want to generate..."
        rows={4}
        value={state.prompt}
        onChange={(e) => dispatch({ type: ActionTypes.SET_PROMPT, payload: e.target.value })}
      />
    </div>
  );
}

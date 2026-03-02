import { useEffect } from "react";
import { useStore, ActionTypes } from "@/store";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { fetchGenerations as fetchGenerationsApi } from "@/services/api";
import GenerationListItem from "./GenerationListItem";

export default function GenerationsList() {
  const { state, dispatch } = useStore();

  useEffect(() => {
    const load = async () => {
      dispatch({ type: ActionTypes.SET_GENERATIONS_LOADING, payload: true });
      try {
        const data = await fetchGenerationsApi();
        dispatch({ type: ActionTypes.SET_GENERATIONS, payload: data });
      } catch {
        dispatch({ type: ActionTypes.SET_GENERATIONS_LOADING, payload: false });
      }
    };
    load();
  }, [dispatch]);

  return (
    <Card className="w-full max-w-3xl">
      <CardHeader>
        <CardTitle>Recent Generations</CardTitle>
      </CardHeader>
      <CardContent>
        {state.generationsLoading ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
            Loading generations...
          </div>
        ) : state.generations.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
            No generations yet. Start by creating one!
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {state.generations.map((item) => (
              <GenerationListItem key={item.item_id} item={item} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

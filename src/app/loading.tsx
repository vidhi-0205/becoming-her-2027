import { LoadingState } from "@/components/ui";

export default function AppLoading() {
  return (
    <div className="py-4">
      <LoadingState message="Opening your space..." />
    </div>
  );
}

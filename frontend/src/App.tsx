import { BrowserRouter, Link } from "react-router-dom";
import { StoreProvider } from "@/store";
import AppRoutes from "@/routes";

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="border-b px-6 py-3 flex items-center gap-6">
        <Link to="/" className="text-lg font-semibold">WorldGen</Link>
        <Link to="/generate" className="text-sm text-muted-foreground hover:text-foreground">Generate</Link>
        <Link to="/batch" className="text-sm text-muted-foreground hover:text-foreground">Batch</Link>
      </nav>
      <main className="container mx-auto px-4">
        {children}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <Layout>
          <AppRoutes />
        </Layout>
      </BrowserRouter>
    </StoreProvider>
  );
}

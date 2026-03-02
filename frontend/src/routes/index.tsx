import { Routes, Route } from "react-router-dom";
import Home from "@/pages/Home";
import Generate from "@/pages/Generate";
import Batch from "@/pages/Batch";
import ItemDetail from "@/pages/ItemDetail";

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/generate" element={<Generate />} />
      <Route path="/batch" element={<Batch />} />
      <Route path="/item/:itemId" element={<ItemDetail />} />
    </Routes>
  );
}

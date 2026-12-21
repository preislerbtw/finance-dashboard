import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import { ProtectedRoute, PublicOnlyRoute } from "./components/ProtectedRoute";
import Categorias from "./pages/Categorias";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Transacoes from "./pages/Transacoes";
import DetailsMonth from "./pages/DetailsMonth";
import Relatorios from "./pages/Relatorios";
import Planejamento from "./pages/Planejamento";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/cadastro" element={<Register />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/transacoes" element={<Transacoes />} />
          <Route path="/categorias" element={<Categorias />} />
          <Route path="/mes/:month" element={<DetailsMonth />} />
          <Route path="/relatorios" element={<Relatorios />} />
          <Route path="/planejamento" element={<Planejamento />} />
          <Route path="/redefinir-senha" element={<ResetPassword />} />
          <Route path="/esqueci-senha" element={<ForgotPassword />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

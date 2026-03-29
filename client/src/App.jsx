import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import HomePage from "./pages/HomePage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RecipesListPage from "./pages/RecipesListPage.jsx";
import RecipeNewPage from "./pages/RecipeNewPage.jsx";

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/recipes" element={<RecipesListPage />} />
        <Route path="/recipes/new" element={<RecipeNewPage />} />
      </Routes>
    </Layout>
  );
}

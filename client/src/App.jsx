import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import HomePage from "./pages/HomePage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import IngredientsPage from "./pages/IngredientsPage.jsx";
import RecipesListPage from "./pages/RecipesListPage.jsx";
import RecipeDetailPage from "./pages/RecipeDetailPage.jsx";
import RecipeNewPage from "./pages/RecipeNewPage.jsx";
import RecipeEditPage from "./pages/RecipeEditPage.jsx";
import SearchPage from "./pages/SearchPage.jsx";

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/ingredients" element={<IngredientsPage />} />
        <Route path="/recipes" element={<RecipesListPage />} />
        <Route
          path="/recipes/new"
          element={
            <ProtectedRoute>
              <RecipeNewPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/recipes/:id/edit"
          element={
            <ProtectedRoute>
              <RecipeEditPage />
            </ProtectedRoute>
          }
        />
        <Route path="/recipes/:id" element={<RecipeDetailPage />} />
      </Routes>
    </Layout>
  );
}

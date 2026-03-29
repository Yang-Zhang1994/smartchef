import { Link } from "react-router-dom";

export default function HomePage() {
  return (
    <div>
      <h1 className="page-title">SmartChef</h1>
      <p className="page-lead">
        Turn what you already have in the kitchen into meals you will actually cook. SmartChef matches
        your ingredients to recipes from our collection so you waste less food and discover new dishes.
      </p>
      <p className="page-lead">
        Create an account to share your own recipes, or browse the community list to get inspired.
      </p>
      <div className="cta-row">
        <Link to="/register" className="btn">
          Create account
        </Link>
        <Link to="/login" className="btn btn-secondary">
          Log in
        </Link>
        <Link to="/recipes" className="btn btn-secondary">
          Browse recipes
        </Link>
      </div>
      <div className="feature-grid">
        <div className="feature-card">
          <h3>Ingredient matching</h3>
          <p>
            Plan meals around what is in your pantry. (Full matching and external API integration
            arrive in Part 3.)
          </p>
        </div>
        <div className="feature-card">
          <h3>Your recipe book</h3>
          <p>Upload recipes with clear steps. Signed-in users can add new recipes to the shared list.</p>
        </div>
        <div className="feature-card">
          <h3>Roles</h3>
          <p>
            Regular users manage their own content; admins can moderate globally, as defined in your
            project plan.
          </p>
        </div>
        <div className="feature-card">
          <h3>Comfortable reading</h3>
          <p>Use the theme toggle in the header for light or dark mode, saved on this device.</p>
        </div>
      </div>
    </div>
  );
}

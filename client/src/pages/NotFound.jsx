import { ErrorState } from '../components/PageStates';

export default function NotFound() {
  return (
    <div className="narrow">
      <ErrorState
        title="Page not found"
        message="That page does not exist. Head back home to start a new transfer."
      />
    </div>
  );
}

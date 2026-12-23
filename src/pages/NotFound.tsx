import { Link } from 'react-router'

export function NotFound() {
  return (
    <div className="card mx-auto max-w-md rounded-xl p-8 text-center">
      <p className="font-headline text-5xl text-accent">404</p>
      <h1 className="mt-3 text-xl">העמוד שחיפשת לא נמצא</h1>
      <Link to="/" className="btn-primary mt-5">חזרה לדף הבית</Link>
    </div>
  )
}

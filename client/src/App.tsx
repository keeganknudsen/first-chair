import { Link, Route, Routes } from 'react-router'
import { PostListPage } from './pages/PostListPage'
import { PostPage } from './pages/PostPage'
import { NotFound } from './components/NotFound'
import { NewPostPage} from './pages/NewPostPage'
import { EditPostPage} from './pages/EditPostPage'
import { LoginPage } from './pages/LoginPage'
import { SignupPage } from './pages/SignupPage'
import { AuthNav } from './components/AuthNav'

function App() {
  return (
    <main>
      <header>
        <h1>
          <Link to="/">First Chair</Link>
        </h1>
        {import.meta.env.DEV && <Link to="/new">New post</Link>}
        <AuthNav />
      </header>
      <Routes>
        <Route path="/" element={<PostListPage />} />
        <Route path="/new" element={<NewPostPage />} />
        <Route path="/posts/:slug" element={<PostPage />} />
        <Route path="/posts/:slug/edit" element={<EditPostPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </main>
  )
}

export default App
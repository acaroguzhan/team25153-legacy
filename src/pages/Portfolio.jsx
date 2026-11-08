import { Link } from 'react-router-dom'
import PageBanner from '../components/ui/PageBanner'
import { useCollection } from '../context/ContentContext'

export default function Portfolio() {
  const portfolios = useCollection('portfolios').portfolios || []

  return (
    <div>
      <PageBanner
        title="Portfolio"
        breadcrumbs={[
          { label: 'Cartesian Robotics', to: '/' },
          { label: 'Portfolio' }
        ]}
      />

      <section className="py-12 md:py-16 bg-white relative">
        {/* Grid pattern background */}
        <div
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `
              linear-gradient(to right, #002147 1px, transparent 1px),
              linear-gradient(to bottom, #002147 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px'
          }}
        />

        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {portfolios.map((portfolio) => (
              <Link
                key={portfolio.slug}
                to={`/flipbook/${portfolio.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-white rounded-lg overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
              >
                {/* Portfolio Image */}
                <div className="relative aspect-[4/3] bg-gray-50 overflow-hidden">
                  <img
                    src={portfolio.image}
                    alt={portfolio.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>

                {/* Portfolio Info */}
                <div className="p-6">
                  <div className="text-xs font-bold text-crimson uppercase tracking-wider mb-2">
                    {portfolio.season}
                  </div>
                  <h3 className="text-xl font-bold text-navy mb-3 group-hover:text-crimson transition-colors">
                    {portfolio.title}
                  </h3>
                  <p className="text-gray-600 text-sm leading-relaxed">
                    {portfolio.content}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

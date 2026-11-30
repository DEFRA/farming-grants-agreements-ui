import { describe, expect, it } from 'vitest'

import { buildViewModel } from './build-view-model.js'

const componentTree = (components) => [
  {
    component: 'grid-row',
    components: [{ component: 'grid-column', width: 'two-thirds', components }]
  }
]

describe('buildViewModel', () => {
  it('builds the default view model', () => {
    expect(buildViewModel()).toEqual({
      pageTitle: 'Agreement',
      agreement: undefined,
      components: [],
      sections: [],
      errors: [],
      showContents: false,
      print: false,
      watermark: undefined,
      layout: 'default'
    })
  })

  it('passes through the GAS service title', () => {
    expect(
      buildViewModel({ serviceTitle: 'Woodland Management Plan' }).serviceTitle
    ).toBe('Woodland Management Plan')
  })

  it('omits the service title when GAS does not send one', () => {
    expect(buildViewModel({})).not.toHaveProperty('serviceTitle')
  })

  it('rewrites a resolved Back link for the agreement UI route', () => {
    expect(
      buildViewModel(
        {
          page: {
            backLink: { text: 'Back to offer', href: '/agreements/PMF123' }
          }
        },
        '/agreement',
        { queryAuthentication: 'signed-token' }
      ).backLink
    ).toEqual({
      text: 'Back to offer',
      href: '/agreement/PMF123?x-encrypted-auth=signed-token'
    })
  })

  it('does not consume legacy content or an actions catalogue', () => {
    const model = buildViewModel({
      content: [{ component: 'paragraph', text: 'Legacy content' }],
      actions: [{ name: 'legacy-action' }]
    })

    expect(model.components).toEqual([])
    expect(model).not.toHaveProperty('actions')
  })

  it('passes the resolved GAS component tree through without an action catalogue', () => {
    const components = componentTree([
      {
        component: 'button',
        text: 'Continue',
        href: '/agreements/PMF123/actions/continue'
      }
    ])

    expect(
      buildViewModel(
        {
          page: { title: 'Your agreement' },
          components,
          errors: []
        },
        '/agreement'
      )
    ).toMatchObject({
      pageTitle: 'Your agreement',
      components: componentTree([
        {
          component: 'button',
          text: 'Continue',
          href: '/agreement/PMF123/actions/continue'
        }
      ]),
      errors: []
    })
  })

  it('uses the navigation URL policy for button links', () => {
    const model = buildViewModel(
      {
        components: componentTree([
          { component: 'button', text: 'Read guidance', href: 'guidance' }
        ])
      },
      '/agreement',
      { queryAuthentication: 'signed-token' }
    )

    expect(model.components[0].components[0].components[0].href).toBe(
      '/agreement/guidance?x-encrypted-auth=signed-token'
    )
  })

  it.each(['guidance', '/guidance'])(
    'preserves an absolute base URL for navigation link %s',
    (href) => {
      const model = buildViewModel(
        {
          components: componentTree([
            { component: 'button', text: 'Read guidance', href }
          ])
        },
        'https://example.com/agreement'
      )

      expect(model.components[0].components[0].components[0].href).toBe(
        'https://example.com/agreement/guidance'
      )
    }
  )

  it('rewrites resolved form and component URLs and injects request transport fields', () => {
    const model = buildViewModel(
      {
        components: componentTree([
          {
            component: 'url',
            href: '/agreements/PMF123/document',
            text: 'View agreement'
          },
          {
            component: 'form',
            method: 'POST',
            formAction: '/agreements/PMF123/actions/accept',
            hiddenFields: [{ name: 'source', value: 'offer' }],
            components: [{ component: 'button', text: 'Accept', submit: true }]
          }
        ])
      },
      '/agreement',
      {
        queryAuthentication: 'signed-token',
        transportMetadata: {
          etag: { name: 'etag', value: 'v1' },
          idempotencyKey: { name: 'key', value: 'id-1' }
        }
      }
    )
    const [url, form] = model.components[0].components[0].components

    expect(url.href).toBe('/agreement/PMF123?x-encrypted-auth=signed-token')
    expect(form).toEqual({
      component: 'form',
      method: 'POST',
      formAction:
        '/agreement/PMF123/actions/accept?x-encrypted-auth=signed-token',
      hiddenFields: [
        { name: 'source', value: 'offer' },
        { name: 'etag', value: 'v1' },
        { name: 'key', value: 'id-1' }
      ],
      components: [{ component: 'button', text: 'Accept', submit: true }]
    })
  })

  it('rewrites resolved URLs in sections', () => {
    const model = buildViewModel(
      {
        sections: [
          {
            id: 'terms',
            components: componentTree([
              {
                component: 'url',
                params: {
                  href: '/agreements/PMF123/actions/review',
                  text: 'Review'
                }
              }
            ])
          }
        ]
      },
      '/agreement'
    )

    expect(
      model.sections[0].components[0].components[0].components[0].params.href
    ).toBe('/agreement/PMF123/actions/review')
  })

  it('does not enforce GAS-owned tree shape, widths or form cardinality', () => {
    const components = [
      {
        component: 'grid-column',
        width: 'provider-owned-width',
        components: [
          {
            component: 'form',
            method: 'POST',
            formAction: '/agreements/PMF123/actions/first',
            components: []
          },
          {
            component: 'form',
            method: 'POST',
            formAction: '/agreements/PMF123/actions/second',
            components: []
          }
        ]
      }
    ]

    expect(() => buildViewModel({ components })).not.toThrow()
  })

  it.each(['javascript:alert(1)', '//evil.example/x', 'http://'])(
    'rejects unsafe resolved button URL %s',
    (href) => {
      expect(() =>
        buildViewModel({
          components: componentTree([
            { component: 'button', text: 'Unsafe', href }
          ])
        })
      ).toThrow()
    }
  )

  it('retains safe external GET links but rejects external form targets', () => {
    expect(
      buildViewModel({
        components: componentTree([
          {
            component: 'button',
            text: 'Guidance',
            href: 'https://example.com/guidance'
          }
        ])
      }).components[0].components[0].components[0].href
    ).toBe('https://example.com/guidance')

    expect(() =>
      buildViewModel({
        components: componentTree([
          {
            component: 'form',
            formAction: 'https://example.com/collect',
            components: []
          }
        ])
      })
    ).toThrow('Unsupported agreement action URL')
  })

  it('preserves root-relative url links at the service root without proxying under baseUrl or leaking query auth', () => {
    const model = buildViewModel(
      {
        components: componentTree([
          {
            component: 'url',
            href: '/farm-payments/terms-and-conditions',
            rootRelative: true,
            text: 'Farm payments technical test terms and conditions (opens in new tab)'
          },
          {
            component: 'url',
            href: '/farm-payments/fptt-information#sec-5-check-if-your-land-is-eligible-for-FPTT-actions',
            rootRelative: true,
            text: 'Read the guidance'
          }
        ])
      },
      '/agreement',
      { queryAuthentication: 'signed-token' }
    )
    const [termsUrl, infoUrl] = model.components[0].components[0].components

    expect(termsUrl.href).toBe('/farm-payments/terms-and-conditions')
    expect(termsUrl).not.toHaveProperty('rootRelative')
    expect(infoUrl.href).toBe(
      '/farm-payments/fptt-information#sec-5-check-if-your-land-is-eligible-for-FPTT-actions'
    )
  })

  it('resolves root-relative url links against the origin of an absolute baseUrl', () => {
    const model = buildViewModel(
      {
        components: componentTree([
          {
            component: 'url',
            href: '/farm-payments/fptt-actions',
            rootRelative: true,
            text: 'Farm payments technical test actions'
          }
        ])
      },
      'https://example.com/agreement'
    )

    expect(model.components[0].components[0].components[0].href).toBe(
      'https://example.com/farm-payments/fptt-actions'
    )
  })

  it('supports root-relative url links in the nested params form for relative and absolute baseUrls without leaking query auth', () => {
    const relativeModel = buildViewModel(
      {
        components: componentTree([
          {
            component: 'url',
            params: {
              href: '/farm-payments/terms-and-conditions',
              rootRelative: true,
              text: 'Terms and conditions'
            }
          }
        ])
      },
      '/agreement',
      { queryAuthentication: 'signed-token' }
    )
    const relativeUrl = relativeModel.components[0].components[0].components[0]

    expect(relativeUrl.params.href).toBe('/farm-payments/terms-and-conditions')
    expect(relativeUrl.params).not.toHaveProperty('rootRelative')

    const absoluteModel = buildViewModel(
      {
        components: componentTree([
          {
            component: 'url',
            params: {
              href: '/farm-payments/fptt-information#sec-5',
              rootRelative: true,
              text: 'Information'
            }
          }
        ])
      },
      'https://example.com/agreement',
      { queryAuthentication: 'signed-token' }
    )
    const absoluteUrl = absoluteModel.components[0].components[0].components[0]

    expect(absoluteUrl.params.href).toBe(
      'https://example.com/farm-payments/fptt-information#sec-5'
    )
    expect(absoluteUrl.params).not.toHaveProperty('rootRelative')
  })

  it('supports outer rootRelative alongside params and preserves url components without href', () => {
    const model = buildViewModel(
      {
        components: componentTree([
          {
            component: 'url',
            rootRelative: true,
            params: {
              href: '/farm-payments/fptt-actions',
              text: 'Actions'
            }
          },
          {
            component: 'url',
            text: 'No link yet'
          },
          {
            component: 'url',
            params: {
              text: 'Nested no link yet'
            }
          }
        ])
      },
      '/agreement'
    )
    const [outerRootRel, emptyFlat, emptyNested] =
      model.components[0].components[0].components

    expect(outerRootRel.params.href).toBe('/farm-payments/fptt-actions')
    expect(outerRootRel).not.toHaveProperty('rootRelative')
    expect(emptyFlat).toEqual({ component: 'url', text: 'No link yet' })
    expect(emptyNested).toEqual({
      component: 'url',
      params: { text: 'Nested no link yet' }
    })
  })

  it.each([
    '',
    undefined,
    'farm-payments/terms-and-conditions',
    '//evil.example/x',
    '/\\evil.example/x',
    '/\\[',
    '/a/..//evil.example/x',
    '/foo/bar/../..//evil.example/x',
    'https://evil.example/x',
    'javascript:alert(1)'
  ])('rejects invalid root-relative url %j with 502', (href) => {
    for (const baseUrl of ['/agreement', 'https://example.com/agreement']) {
      for (const component of [
        { component: 'url', href, rootRelative: true, text: 'Invalid link' },
        {
          component: 'url',
          params: { href, rootRelative: true, text: 'Invalid link' }
        }
      ]) {
        let caught
        try {
          buildViewModel({ components: componentTree([component]) }, baseUrl)
        } catch (error) {
          caught = error
        }

        expect(caught).toMatchObject({
          isBoom: true,
          message: 'Unsupported agreement URL',
          output: { statusCode: 502 }
        })
      }
    }
  })
})

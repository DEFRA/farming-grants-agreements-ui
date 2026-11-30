import { load } from 'cheerio'
import { describe, expect, test, vi } from 'vitest'

import { config } from '#~/config/config.js'
import { nunjucksConfig } from '#~/config/nunjucks/nunjucks.js'
import { configDrivenAgreementController } from './controller.js'

const fpttAgreementSummary = {
  agreementNumber: 'FPTT900000001',
  code: 'frps-private-beta',
  clientRef: 'fptt-client-ref-001',
  identifiers: { sbi: '900000013' },
  state: 'offered',
  version: 1,
  applicant: {
    business: { name: 'River Meadow Farm' },
    customer: { name: { first: 'Alex', last: 'Farmer' } }
  }
}

const renderFpttGasPage = (
  renderModel,
  headers = { 'x-base-url': '/agreement' }
) => {
  const environment = nunjucksConfig.options.compileOptions.environment
  let renderedPage
  const request = {
    pre: {
      data: {
        source: 'gas',
        serviceTitle: 'Farm payments',
        agreement: fpttAgreementSummary,
        ...renderModel
      }
    },
    headers
  }
  const response = {
    header: vi.fn().mockReturnThis()
  }
  const h = {
    view: vi.fn((template, model) => {
      renderedPage = environment.render(`${template}.njk`, {
        ...nunjucksConfig.options.context,
        serviceTitle: config.get('serviceTitle'),
        getAssetPath: () => '',
        buildUrl: (url) => url,
        ...model
      })
      return response
    })
  }

  configDrivenAgreementController.handler(request, h)
  return load(renderedPage)
}

describe('FPTT config-driven GAS pages', () => {
  test('renders offered page with root-relative guidance links, agreement links under baseUrl, tables, and contact panel', () => {
    const $ = renderFpttGasPage({
      page: { name: 'offered', title: 'Review your agreement offer' },
      components: [
        {
          component: 'grid-row',
          components: [
            {
              component: 'grid-column',
              width: 'two-thirds',
              components: [
                {
                  component: 'heading',
                  level: 1,
                  text: 'Review your agreement offer'
                },
                {
                  component: 'unordered-list',
                  items: [
                    {
                      component: 'url',
                      href: '/farm-payments/terms-and-conditions',
                      rootRelative: true,
                      text: 'Farm payments technical test terms and conditions (opens in new tab)',
                      classes: 'govuk-link',
                      target: '_blank',
                      rel: 'noopener noreferrer'
                    },
                    {
                      component: 'url',
                      href: '/farm-payments/fptt-information',
                      rootRelative: true,
                      text: 'Farm payments technical test information (opens in new tab)',
                      classes: 'govuk-link',
                      target: '_blank',
                      rel: 'noopener noreferrer'
                    },
                    {
                      component: 'url',
                      href: '/farm-payments/fptt-actions',
                      rootRelative: true,
                      text: 'Farm payments technical test actions (opens in new tab)',
                      classes: 'govuk-link',
                      target: '_blank',
                      rel: 'noopener noreferrer'
                    }
                  ]
                },
                {
                  component: 'paragraph',
                  items: [
                    {
                      component: 'url',
                      href: '/agreements/FPTT900000001/document',
                      text: 'View a printable version of your draft agreement (opens in new tab)',
                      classes: 'govuk-link',
                      target: '_blank'
                    }
                  ]
                }
              ]
            }
          ]
        },
        {
          component: 'grid-row',
          components: [
            {
              component: 'grid-column',
              width: 'full',
              components: [
                {
                  component: 'table',
                  classes:
                    'govuk-table--small-text-until-tablet table-bordered',
                  head: [
                    { text: 'Action' },
                    { text: 'Code' },
                    { text: 'Annual payment rate' },
                    { text: 'First payment' },
                    { text: 'Subsequent payments' },
                    { text: 'Annual payment value' }
                  ],
                  rows: [
                    [
                      {
                        text: 'CMOR1: Assess moorland and produce a written record'
                      },
                      { text: 'CMOR1' },
                      { text: '£10.60 per ha' },
                      { text: '£12.16', classes: '' },
                      { text: '£12.10', classes: '' },
                      { text: '£48.42', classes: '' }
                    ],
                    [
                      { text: '' },
                      { text: '' },
                      { text: '' },
                      { text: '£12.16', classes: 'govuk-!-font-weight-bold' },
                      { text: '£12.10', classes: 'govuk-!-font-weight-bold' },
                      { text: '£48.42', classes: 'govuk-!-font-weight-bold' }
                    ]
                  ]
                }
              ]
            }
          ]
        },
        {
          component: 'grid-row',
          components: [
            {
              component: 'grid-column',
              width: 'two-thirds',
              components: [
                {
                  component: 'container',
                  classes: 'app-contact-panel',
                  items: [
                    {
                      component: 'heading',
                      level: 2,
                      size: 'm',
                      text: 'If you need to amend your agreement offer'
                    },
                    {
                      component: 'paragraph',
                      text: 'Telephone: 020 8026 2395'
                    }
                  ]
                },
                {
                  component: 'button',
                  href: '/agreements/FPTT900000001/actions/accept',
                  text: 'Continue'
                }
              ]
            }
          ]
        }
      ]
    })

    expect($('.govuk-service-navigation').text().trim()).toBe('Farm payments')
    expect($('a[href="/farm-payments/terms-and-conditions"]')).toHaveLength(1)
    expect($('a[href="/farm-payments/fptt-information"]')).toHaveLength(1)
    expect($('a[href="/farm-payments/fptt-actions"]')).toHaveLength(1)
    expect($('a[href^="/agreement/farm-payments/"]')).toHaveLength(0)
    expect($('a[href="/agreement/FPTT900000001"]')).toHaveLength(1)
    expect(
      $('a.govuk-button[href="/agreement/FPTT900000001/actions/accept"]')
        .text()
        .trim()
    ).toBe('Continue')
    expect($('.app-contact-panel')).toHaveLength(1)
    expect($('table.govuk-table--small-text-until-tablet')).toHaveLength(1)
    expect($('table .govuk-\\!-font-weight-bold')).toHaveLength(3)
  })

  test('renders accepted confirmation page with root-relative consent anchors', () => {
    const $ = renderFpttGasPage({
      agreement: { ...fpttAgreementSummary, state: 'accepted', version: 2 },
      page: { name: 'accepted', title: 'Offer accepted' },
      components: [
        {
          component: 'grid-row',
          components: [
            {
              component: 'grid-column',
              width: 'two-thirds',
              components: [
                {
                  component: 'panel',
                  title: 'Agreement offer accepted',
                  items: [
                    { text: 'The start date for this agreement is' },
                    { component: 'line-break' },
                    { text: '1 September 2025' }
                  ]
                },
                {
                  component: 'paragraph',
                  text: 'Your agreement number is FPTT900000001.'
                },
                {
                  component: 'unordered-list',
                  items: [
                    {
                      component: 'container',
                      items: [
                        { text: 'a ' },
                        {
                          component: 'url',
                          href: '/farm-payments/fptt-information#sec-5-check-if-your-land-is-eligible-for-FPTT-actions',
                          rootRelative: true,
                          text: 'Historic Environment Farm Environment Record (HEFER) (opens in new tab)',
                          classes: 'govuk-link',
                          target: '_blank',
                          rel: 'noopener noreferrer'
                        },
                        { text: ' from Historic England' }
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    })

    expect($('.govuk-panel__title').text().trim()).toBe(
      'Agreement offer accepted'
    )
    expect($('.govuk-panel__body').text()).toContain('1 September 2025')
    expect(
      $(
        'a[href="/farm-payments/fptt-information#sec-5-check-if-your-land-is-eligible-for-FPTT-actions"]'
      )
    ).toHaveLength(1)
  })

  test('renders FPTT agreement document with accessible contents, print button, watermark, and responsive tables', () => {
    const sectionSpecs = [
      ['intro', 'Introduction and overview'],
      ['parties', 'Parties to the agreement'],
      ['land', 'Land covered by the agreement'],
      ['actions', 'Summary of actions'],
      ['payment', 'Payments'],
      ['schedule', 'Agreement duration'],
      ['signature', 'Electronic signature'],
      ['protection', 'Data protection']
    ]

    const $ = renderFpttGasPage({
      page: {
        name: 'document',
        title: 'Farm payments technical test agreement document',
        layout: 'document',
        contents: true,
        print: true,
        watermark: { text: 'DRAFT' }
      },
      components: [
        {
          component: 'grid-row',
          components: [
            {
              component: 'grid-column',
              width: 'full',
              components: [
                {
                  component: 'notification-banner',
                  title: 'This is a draft version of your agreement',
                  items: [
                    {
                      component: 'paragraph',
                      text: 'You will receive the final agreement once you accept your agreement offer.'
                    }
                  ]
                },
                {
                  component: 'heading',
                  level: 1,
                  text: 'Farm payments technical test agreement document'
                },
                {
                  component: 'description-list',
                  classes: 'govuk-body dataset-info',
                  rows: [
                    {
                      label: { text: 'Agreement holder:' },
                      value: { text: 'River Meadow Farm' }
                    },
                    {
                      label: { text: 'Agreement start date:' },
                      value: { text: 'XXXXX' }
                    }
                  ]
                }
              ]
            }
          ]
        }
      ],
      sections: sectionSpecs.map(([id, title]) => ({
        id,
        title,
        components: [
          {
            component: 'paragraph',
            text: `Section content for ${title}`
          }
        ]
      }))
    })

    expect($('body').hasClass('view-agreement-has-watermark')).toBe(true)
    expect($('.print-watermark').text().trim()).toBe('DRAFT')
    expect($('.print-watermark').attr('aria-hidden')).toBe('true')
    expect($('.govuk-notification-banner__heading').text().trim()).toBe(
      'This is a draft version of your agreement'
    )
    expect($('dl.dataset-info dt')).toHaveLength(2)
    expect($('nav.govuk-\\!-display-none-print')).toHaveLength(1)
    expect($('#contents a')).toHaveLength(8)
    expect($('#contents a').first().attr('href')).toBe('#intro')
    expect($('#contents a').last().attr('href')).toBe('#protection')
    expect($('[data-module="print-link"]').text().trim()).toBe(
      'Print this page'
    )
    expect($('h1').text().trim()).toBe(
      'Farm payments technical test agreement document'
    )
    expect($('h2#intro').text().trim()).toBe('1. Introduction and overview')
    expect($('h2#protection').text().trim()).toBe('8. Data protection')
  })
})

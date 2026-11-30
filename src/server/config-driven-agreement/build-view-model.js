import path from 'node:path'

import Boom from '@hapi/boom'

import {
  appendQueryAuthentication,
  translateAgreementPath
} from '#~/server/agreement/agreement-paths.js'

const absoluteUrlPattern = /^[a-z][a-z\d+.-]*:/i
const allowedExternalProtocols = new Set(['http:', 'https:', 'mailto:'])
const unsupportedActionUrlMessage = 'Unsupported agreement action URL'

const isAbsoluteUrl = (value) =>
  absoluteUrlPattern.test(value) || value.startsWith('//')

const shouldPreservePath = (value) =>
  typeof value !== 'string' || !value || value.startsWith('#')

const isWithinBaseUrl = (value, baseUrl) =>
  baseUrl !== '/' && (value === baseUrl || value.startsWith(`${baseUrl}/`))

const isAllowedExternalUrl = (value) => {
  if (!absoluteUrlPattern.test(value)) {
    return false
  }

  try {
    return allowedExternalProtocols.has(new URL(value).protocol)
  } catch {
    return false
  }
}

const returnAllowedExternalUrl = (value) => {
  if (isAllowedExternalUrl(value)) {
    return value
  }

  throw Boom.badGateway('Unsupported agreement URL')
}

const joinBasePath = (baseUrl, value) => {
  if (!absoluteUrlPattern.test(baseUrl)) {
    return path.posix.join(baseUrl, value)
  }

  const base = new URL(baseUrl)
  return new URL(path.posix.join(base.pathname, value), base).toString()
}

const buildRootRelativePath = (baseUrl, value) => {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//')
  ) {
    throw Boom.badGateway('Unsupported agreement URL')
  }

  let normalized
  try {
    normalized = new URL(value, 'https://example.invalid')
  } catch {
    throw Boom.badGateway('Unsupported agreement URL')
  }

  if (
    normalized.origin !== 'https://example.invalid' ||
    normalized.pathname.startsWith('//')
  ) {
    throw Boom.badGateway('Unsupported agreement URL')
  }

  const rootPath = `${normalized.pathname}${normalized.search}${normalized.hash}`

  if (!absoluteUrlPattern.test(baseUrl)) {
    return rootPath
  }

  return new URL(rootPath, new URL(baseUrl).origin).toString()
}

const buildProxiedPath = (baseUrl, value, queryAuthentication) => {
  if (shouldPreservePath(value)) {
    return value
  }

  const translatedAgreementPath = translateAgreementPath(
    value,
    baseUrl,
    queryAuthentication
  )
  if (translatedAgreementPath) {
    return translatedAgreementPath
  }

  if (isAbsoluteUrl(value)) {
    return returnAllowedExternalUrl(value)
  }

  if (isWithinBaseUrl(value, baseUrl)) {
    return appendQueryAuthentication(value, queryAuthentication)
  }

  return appendQueryAuthentication(
    joinBasePath(baseUrl, value),
    queryAuthentication
  )
}

const buildAgreementActionHref = (baseUrl, href, queryAuthentication) => {
  if (typeof href !== 'string' || !href) {
    throw Boom.badGateway(unsupportedActionUrlMessage)
  }

  const translatedAgreementPath = translateAgreementPath(
    href,
    baseUrl,
    queryAuthentication
  )
  if (translatedAgreementPath) {
    return translatedAgreementPath
  }

  throw Boom.badGateway(unsupportedActionUrlMessage)
}

const appendTransportFields = (fields, transportMetadata) => [
  ...(fields ?? []),
  ...(transportMetadata === undefined
    ? []
    : [transportMetadata.etag, transportMetadata.idempotencyKey])
]

const buildUrlComponent = (component, baseUrl, queryAuthentication) => {
  const { rootRelative: componentRootRelative, ...restComponent } = component
  const hasParams =
    restComponent.params !== null && typeof restComponent.params === 'object'
  const urlParams = hasParams ? restComponent.params : restComponent
  const { href, rootRelative: paramsRootRelative, ...restUrlParams } = urlParams
  const isRootRelative = Boolean(paramsRootRelative ?? componentRootRelative)

  if (isRootRelative) {
    const rewrittenHref = buildRootRelativePath(baseUrl, href)
    return hasParams
      ? { ...restComponent, params: { ...restUrlParams, href: rewrittenHref } }
      : { ...restUrlParams, href: rewrittenHref }
  }

  if (!href) {
    return hasParams
      ? { ...restComponent, params: restUrlParams }
      : restUrlParams
  }

  const rewrittenHref = buildProxiedPath(baseUrl, href, queryAuthentication)

  return hasParams
    ? { ...restComponent, params: { ...restUrlParams, href: rewrittenHref } }
    : { ...restUrlParams, href: rewrittenHref }
}

const adaptComponentTransport = (
  component,
  baseUrl,
  queryAuthentication,
  transportMetadata
) => {
  if (component.component === 'form') {
    return {
      ...component,
      formAction: buildAgreementActionHref(
        baseUrl,
        component.formAction,
        queryAuthentication
      ),
      hiddenFields: appendTransportFields(
        component.hiddenFields,
        transportMetadata
      )
    }
  }

  return component.href
    ? {
        ...component,
        href: buildProxiedPath(baseUrl, component.href, queryAuthentication)
      }
    : component
}

const buildComponentUrls = (
  value,
  baseUrl,
  queryAuthentication,
  transportMetadata
) => {
  if (Array.isArray(value)) {
    return value.map((item) =>
      buildComponentUrls(item, baseUrl, queryAuthentication, transportMetadata)
    )
  }

  if (!value || typeof value !== 'object') {
    return value
  }

  if (value.component === 'url') {
    return buildUrlComponent(value, baseUrl, queryAuthentication)
  }

  const component = Object.fromEntries(
    Object.entries(value).map(([name, childValue]) => [
      name,
      buildComponentUrls(
        childValue,
        baseUrl,
        queryAuthentication,
        transportMetadata
      )
    ])
  )

  return adaptComponentTransport(
    component,
    baseUrl,
    queryAuthentication,
    transportMetadata
  )
}

const buildSections = (
  sections,
  baseUrl,
  queryAuthentication,
  transportMetadata
) =>
  sections.map((section) => ({
    ...section,
    components: buildComponentUrls(
      section.components ?? [],
      baseUrl,
      queryAuthentication,
      transportMetadata
    )
  }))

const buildPageViewModel = (renderModel, page) => ({
  pageTitle: page.title ?? renderModel.title ?? 'Agreement',
  showContents: page.contents ?? false,
  print: page.print ?? false,
  watermark: page.watermark,
  layout: page.layout ?? renderModel.layout ?? 'default'
})

const buildBackLink = (backLink, baseUrl, queryAuthentication) => {
  if (!backLink?.href) {
    return undefined
  }

  return {
    ...backLink,
    href: buildProxiedPath(baseUrl, backLink.href, queryAuthentication)
  }
}

export const buildViewModel = (
  renderModel = {},
  baseUrl = '/',
  { queryAuthentication, transportMetadata } = {}
) => {
  const page = renderModel.page ?? {}

  return {
    ...buildPageViewModel(renderModel, page),
    // Only set when GAS sends one: an undefined key would replace the
    // configured serviceTitle in the global view context.
    ...(renderModel.serviceTitle && { serviceTitle: renderModel.serviceTitle }),
    backLink: buildBackLink(page.backLink, baseUrl, queryAuthentication),
    agreement: renderModel.agreement,
    components: buildComponentUrls(
      renderModel.components ?? [],
      baseUrl,
      queryAuthentication,
      transportMetadata
    ),
    sections: buildSections(
      renderModel.sections ?? [],
      baseUrl,
      queryAuthentication,
      transportMetadata
    ),
    errors: renderModel.errors ?? []
  }
}

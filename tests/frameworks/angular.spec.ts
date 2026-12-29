import '@angular/compiler'
import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing'
import { injectQuery, provideTanStackQuery, QueryClient } from '@tanstack/angular-query'
import { menusQuery, outline, testRendering } from './suite'

class Menus {
    query = injectQuery(() => menusQuery)
    outline = outline
}
Component({ selector: 'test-menus', template: '{{ outline(query.data()) }}' })(Menus)

TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting())

testRendering('Angular', () => {
    const client = new QueryClient()
    TestBed.configureTestingModule({ providers: [provideTanStackQuery(() => client)] })
    const fixture = TestBed.createComponent(Menus)
    fixture.autoDetectChanges()

    return { client, text: () => fixture.nativeElement.textContent, unmount: () => TestBed.resetTestingModule() }
})
